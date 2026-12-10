import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { families, recipes, users } from "@/db/schema";
import { ensureDefaultCategories } from "@/lib/categories";
import { DomainError, isUniqueViolation } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import type { PublicUser, SessionUser } from "@/lib/types";
import { emailSchema, profileSchema, registerSchema, type ProfileInput, type RegisterInput } from "@/lib/validators";

const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const publicColumns = {
  id: users.id,
  name: users.name,
  imageUrl: users.imageUrl,
  bio: users.bio,
};

function toSessionUser(row: SessionUser): SessionUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    imageUrl: row.imageUrl,
    bio: row.bio,
    familyId: row.familyId,
    familyName: row.familyName,
    joinCode: row.joinCode,
  };
}

function createJoinCode(): string {
  const bytes = randomBytes(8);
  return Array.from(bytes, (byte) => JOIN_CODE_ALPHABET[byte % JOIN_CODE_ALPHABET.length] ?? "A").join("");
}

async function insertFamily(db: AppDatabase, name: string): Promise<{ id: string; name: string; joinCode: string }> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const inserted = await db
        .insert(families)
        .values({ name, joinCode: createJoinCode() })
        .returning({ id: families.id, name: families.name, joinCode: families.joinCode });
      const family = inserted[0];
      if (!family) throw new Error("Family insert failed.");
      return family;
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 4) throw error;
    }
  }
  throw new DomainError("Could not create a family code. Try again.");
}

export async function createUser(db: AppDatabase, input: RegisterInput): Promise<SessionUser> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("Check the account details and try again.");

  const passwordHash = await hashPassword(parsed.data.password);
  const account = parsed.data;

  try {
    return await db.transaction(async (tx) => {
      const database = tx as unknown as AppDatabase;
      const family =
        account.membership === "create"
          ? await insertFamily(database, account.familyName)
          : await (async () => {
              const rows = await database
                .select({ id: families.id, name: families.name, joinCode: families.joinCode })
                .from(families)
                .where(eq(families.joinCode, account.joinCode))
                .limit(1);
              const match = rows[0];
              if (!match) {
                throw new DomainError("That family code doesn't match a cookbook. Ask someone in the family for theirs.");
              }
              return match;
            })();
      await ensureDefaultCategories(database, family.id);

      const inserted = await database
        .insert(users)
        .values({
          familyId: family.id,
          name: account.name,
          email: account.email,
          passwordHash,
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          imageUrl: users.imageUrl,
          bio: users.bio,
        });
      const user = inserted[0];
      if (!user) throw new Error("Account insert failed.");
      return {
        ...user,
        familyId: family.id,
        familyName: family.name,
        joinCode: family.joinCode,
      };
    });
  } catch (error) {
    if (error instanceof DomainError) throw error;
    if (isUniqueViolation(error)) {
      throw new DomainError("An account with that email already exists.");
    }
    throw error;
  }
}

export async function verifyLogin(
  db: AppDatabase,
  email: string,
  password: string,
): Promise<SessionUser | null> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return null;

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      imageUrl: users.imageUrl,
      bio: users.bio,
      passwordHash: users.passwordHash,
      familyId: families.id,
      familyName: families.name,
      joinCode: families.joinCode,
    })
    .from(users)
    .innerJoin(families, eq(families.id, users.familyId))
    .where(eq(users.email, parsed.data))
    .limit(1);

  const user = rows[0];
  const hash = user?.passwordHash ?? (await hashPassword("not-a-real-password"));
  const matches = await verifyPassword(password, hash);
  if (!user || !matches) return null;
  return toSessionUser(user);
}

export async function updateProfile(
  db: AppDatabase,
  userId: string,
  input: ProfileInput,
  imageUrl?: string,
): Promise<void> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("Check your profile and try again.");

  await db
    .update(users)
    .set({
      name: parsed.data.name,
      bio: parsed.data.bio,
      ...(imageUrl ? { imageUrl } : {}),
    })
    .where(eq(users.id, userId));
}

export async function changePassword(
  db: AppDatabase,
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const rows = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const row = rows[0];
  if (!row) throw new DomainError("We couldn't find that account.");

  const matches = await verifyPassword(currentPassword, row.passwordHash);
  if (!matches) throw new DomainError("The current password doesn't match.");

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, userId));
}

export async function getUser(
  db: AppDatabase,
  userId: string,
  familyId: string,
): Promise<(PublicUser & { createdAt: Date }) | null> {
  const rows = await db
    .select({ ...publicColumns, createdAt: users.createdAt })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.familyId, familyId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listFamily(
  db: AppDatabase,
  familyId: string,
): Promise<(PublicUser & { recipeCount: number })[]> {
  const [members, counts] = await Promise.all([
    db.select(publicColumns).from(users).where(eq(users.familyId, familyId)).orderBy(users.name),
    db
      .select({
        authorId: recipes.authorId,
        recipeCount: sql<number>`cast(count(*) as int)`,
      })
      .from(recipes)
      .where(eq(recipes.familyId, familyId))
      .groupBy(recipes.authorId),
  ]);

  const byAuthor = new Map(counts.map((row) => [row.authorId, Number(row.recipeCount)]));
  return members.map((person) => ({
    ...person,
    recipeCount: byAuthor.get(person.id) ?? 0,
  }));
}
