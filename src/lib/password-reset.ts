import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { passwordResets, sessions, users } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { appOrigin, passwordResetMessage, type Mailer } from "@/lib/mail";
import { hashPassword } from "@/lib/passwords";
import { hashSessionToken } from "@/lib/sessions";
import { emailSchema, passwordSchema } from "@/lib/validators";

const RESET_MS = 60 * 60 * 1000;

export async function requestPasswordReset(
  db: AppDatabase,
  mailer: Mailer,
  email: string,
  origin = appOrigin(),
): Promise<"sent" | "absent"> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return "absent";

  const rows = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.email, parsed.data))
    .limit(1);
  const user = rows[0];
  if (!user) return "absent";

  const token = randomBytes(32).toString("base64url");
  await db
    .delete(passwordResets)
    .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));
  await db.insert(passwordResets).values({
    userId: user.id,
    tokenHash: hashSessionToken(token),
    expiresAt: new Date(Date.now() + RESET_MS),
  });
  await mailer.send(passwordResetMessage(user, origin, token));
  return "sent";
}

export async function resetPassword(db: AppDatabase, token: string, newPassword: string): Promise<void> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) {
    throw new DomainError(parsed.error.issues[0]?.message ?? "Choose a stronger password.");
  }

  const rows = await db
    .select({
      id: passwordResets.id,
      userId: passwordResets.userId,
      expiresAt: passwordResets.expiresAt,
      usedAt: passwordResets.usedAt,
    })
    .from(passwordResets)
    .where(eq(passwordResets.tokenHash, hashSessionToken(token)))
    .limit(1);
  const reset = rows[0];
  if (!reset || reset.usedAt || reset.expiresAt.getTime() <= Date.now()) {
    throw new DomainError("That reset link is missing or no longer works.");
  }

  const passwordHash = await hashPassword(parsed.data);
  const usedAt = new Date();
  await db.transaction(async (tx) => {
    const database = tx as unknown as AppDatabase;
    await database.update(users).set({ passwordHash }).where(eq(users.id, reset.userId));
    await database.update(passwordResets).set({ usedAt }).where(eq(passwordResets.id, reset.id));
    await database.delete(sessions).where(eq(sessions.userId, reset.userId));
  });
}
