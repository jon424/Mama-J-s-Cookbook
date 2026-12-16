import { and, desc, eq, ilike, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { collaborators, ingredients, recipes, steps, users } from "@/db/schema";
import { assignRecipeCategories, categoriesForRecipes } from "@/lib/categories";
import { AuthzError, DomainError, NotFoundError } from "@/lib/errors";
import {
  canDeleteRecipe,
  canEditRecipe,
  canManageCollaborators,
  type RecipeAccess,
} from "@/lib/permissions";
import type { PublicUser } from "@/lib/types";
import { emailSchema, recipeSchema, type RecipeInput } from "@/lib/validators";

export type RecipeSummary = {
  id: string;
  title: string;
  serves: string | null;
  cookingTime: string | null;
  imageUrl: string | null;
  categories: string[];
  createdAt: Date;
  author: Pick<PublicUser, "id" | "name" | "imageUrl">;
  commentCount: number;
  likeCount: number;
};

export type RecipeDetail = {
  id: string;
  title: string;
  serves: string | null;
  cookingTime: string | null;
  preheat: string | null;
  imageUrl: string | null;
  categories: string[];
  createdAt: Date;
  updatedAt: Date;
  author: PublicUser;
  ingredients: {
    id: string;
    amount: string;
    unit: string;
    name: string;
    note: string | null;
  }[];
  steps: { id: string; body: string }[];
  collaborators: PublicUser[];
  access: RecipeAccess;
};

function requireRecipe(input: RecipeInput): RecipeInput {
  const parsed = recipeSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("That recipe isn't complete yet.");
  return parsed.data;
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

type StoredRecipeAccess = RecipeAccess & { familyId: string };

async function loadAccess(db: AppDatabase, recipeId: string): Promise<StoredRecipeAccess | null> {
  const recipeRows = await db
    .select({ authorId: recipes.authorId, familyId: recipes.familyId })
    .from(recipes)
    .where(eq(recipes.id, recipeId))
    .limit(1);
  const recipe = recipeRows[0];
  if (!recipe) return null;

  const editorRows = await db
    .select({ userId: collaborators.userId })
    .from(collaborators)
    .where(eq(collaborators.recipeId, recipeId));

  return {
    authorId: recipe.authorId,
    familyId: recipe.familyId,
    collaboratorIds: editorRows.map((row) => row.userId),
  };
}

async function requireFamilyAccess(db: AppDatabase, actorId: string, recipeId: string): Promise<StoredRecipeAccess> {
  const access = await loadAccess(db, recipeId);
  if (!access) throw new NotFoundError("We couldn't find that recipe.");

  const actorRows = await db
    .select({ familyId: users.familyId })
    .from(users)
    .where(eq(users.id, actorId))
    .limit(1);
  if (actorRows[0]?.familyId !== access.familyId) {
    throw new NotFoundError("We couldn't find that recipe.");
  }
  return access;
}

function searchPattern(search: string | undefined): string | null {
  if (!search) return null;
  const cleaned = search.trim().replace(/[%_\\]/g, "");
  if (!cleaned) return null;
  return `%${cleaned}%`;
}

type RecipeListOptions = { familyId: string; search?: string; authorId?: string; category?: string };

function recipeListFilters(options: RecipeListOptions) {
  const pattern = searchPattern(options.search);
  const category = options.category?.trim().toLowerCase() ?? "";
  const filters = [eq(recipes.familyId, options.familyId)];
  if (options.authorId) filters.push(eq(recipes.authorId, options.authorId));
  if (pattern) filters.push(ilike(recipes.title, pattern));
  if (category) {
    filters.push(sql`exists (
      select 1
      from recipe_categories
      inner join categories on categories.id = recipe_categories.category_id
      where recipe_categories.recipe_id = ${recipes.id}
        and lower(categories.name) = ${category}
    )`);
  }
  return and(...filters);
}

export async function countRecipes(db: AppDatabase, options: RecipeListOptions): Promise<number> {
  const rows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(recipes)
    .where(recipeListFilters(options));
  return Number(rows[0]?.total ?? 0);
}

export async function listRecipes(
  db: AppDatabase,
  options: RecipeListOptions & { limit?: number; offset?: number },
): Promise<RecipeSummary[]> {
  const rows = await db
    .select({
      id: recipes.id,
      title: recipes.title,
      serves: recipes.serves,
      cookingTime: recipes.cookingTime,
      imageUrl: recipes.imageUrl,
      createdAt: recipes.createdAt,
      authorId: users.id,
      authorName: users.name,
      authorImageUrl: users.imageUrl,
      commentCount: sql<number>`(select count(*)::int from comments where comments.recipe_id = ${recipes.id})`,
      likeCount: sql<number>`(select count(*)::int from likes where likes.recipe_id = ${recipes.id})`,
    })
    .from(recipes)
    .innerJoin(users, eq(users.id, recipes.authorId))
    .where(recipeListFilters(options))
    .orderBy(desc(recipes.createdAt))
    .limit(options.limit ?? 100)
    .offset(options.offset ?? 0);

  const namesByRecipe = await categoriesForRecipes(db, rows.map((row) => row.id));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    serves: row.serves,
    cookingTime: row.cookingTime,
    imageUrl: row.imageUrl,
    categories: namesByRecipe.get(row.id) ?? [],
    createdAt: row.createdAt,
    author: { id: row.authorId, name: row.authorName, imageUrl: row.authorImageUrl },
    commentCount: Number(row.commentCount),
    likeCount: Number(row.likeCount),
  }));
}

export async function listCollaborations(
  db: AppDatabase,
  userId: string,
): Promise<{ id: string; title: string }[]> {
  return db
    .select({ id: recipes.id, title: recipes.title })
    .from(collaborators)
    .innerJoin(recipes, eq(recipes.id, collaborators.recipeId))
    .where(eq(collaborators.userId, userId))
    .orderBy(desc(recipes.updatedAt));
}

export async function getRecipe(
  db: AppDatabase,
  recipeId: string,
  familyId: string,
): Promise<RecipeDetail | null> {
  const recipeRows = await db
    .select()
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.familyId, familyId)))
    .limit(1);
  const recipe = recipeRows[0];
  if (!recipe) return null;

  const authorRows = await db
    .select({
      id: users.id,
      name: users.name,
      imageUrl: users.imageUrl,
      bio: users.bio,
    })
    .from(users)
    .where(eq(users.id, recipe.authorId))
    .limit(1);
  const author = authorRows[0];
  if (!author) return null;

  const ingredientRows = await db
    .select()
    .from(ingredients)
    .where(eq(ingredients.recipeId, recipeId))
    .orderBy(ingredients.position);
  const stepRows = await db
    .select()
    .from(steps)
    .where(eq(steps.recipeId, recipeId))
    .orderBy(steps.position);
  const collaboratorRows = await db
    .select({
      id: users.id,
      name: users.name,
      imageUrl: users.imageUrl,
      bio: users.bio,
    })
    .from(collaborators)
    .innerJoin(users, eq(users.id, collaborators.userId))
    .where(eq(collaborators.recipeId, recipeId))
    .orderBy(users.name);

  const namesByRecipe = await categoriesForRecipes(db, [recipeId]);

  return {
    id: recipe.id,
    title: recipe.title,
    serves: recipe.serves,
    cookingTime: recipe.cookingTime,
    preheat: recipe.preheat,
    imageUrl: recipe.imageUrl,
    categories: namesByRecipe.get(recipeId) ?? [],
    createdAt: recipe.createdAt,
    updatedAt: recipe.updatedAt,
    author,
    ingredients: ingredientRows.map((row) => ({
      id: row.id,
      amount: row.amount,
      unit: row.unit,
      name: row.name,
      note: row.note,
    })),
    steps: stepRows.map((row) => ({ id: row.id, body: row.body })),
    collaborators: collaboratorRows,
    access: {
      authorId: recipe.authorId,
      collaboratorIds: collaboratorRows.map((row) => row.id),
    },
  };
}

async function replaceParts(db: AppDatabase, recipeId: string, input: RecipeInput) {
  await db.delete(ingredients).where(eq(ingredients.recipeId, recipeId));
  await db.delete(steps).where(eq(steps.recipeId, recipeId));
  await db.insert(ingredients).values(
    input.ingredients.map((item, position) => ({
      recipeId,
      position,
      amount: item.amount,
      unit: item.unit,
      name: item.name,
      note: blankToNull(item.note),
    })),
  );
  await db.insert(steps).values(
    input.steps.map((step, position) => ({
      recipeId,
      position,
      body: step.body,
    })),
  );
}

export async function createRecipe(
  db: AppDatabase,
  authorId: string,
  input: RecipeInput,
  imageUrl: string | null,
): Promise<{ id: string }> {
  const recipe = requireRecipe(input);
  const authors = await db
    .select({ familyId: users.familyId })
    .from(users)
    .where(eq(users.id, authorId))
    .limit(1);
  const author = authors[0];
  if (!author) throw new NotFoundError("We couldn't find that account.");

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(recipes)
      .values({
        familyId: author.familyId,
        authorId,
        title: recipe.title,
        serves: recipe.serves,
        cookingTime: recipe.cookingTime,
        preheat: recipe.preheat,
        imageUrl,
      })
      .returning({ id: recipes.id });
    const created = inserted[0];
    if (!created) throw new Error("Recipe insert failed.");
    const database = tx as unknown as AppDatabase;
    await replaceParts(database, created.id, recipe);
    await assignRecipeCategories(database, author.familyId, created.id, recipe.categories);
    return created;
  });
}

export async function updateRecipe(
  db: AppDatabase,
  actorId: string,
  recipeId: string,
  input: RecipeInput,
  imageUrl?: string,
): Promise<void> {
  const recipe = requireRecipe(input);
  const access = await requireFamilyAccess(db, actorId, recipeId);
  if (!canEditRecipe({ id: actorId }, access)) {
    throw new AuthzError("Only the cook who wrote this recipe, or someone they invited, can change it.");
  }

  await db.transaction(async (tx) => {
    const database = tx as unknown as AppDatabase;
    await database
      .update(recipes)
      .set({
        title: recipe.title,
        serves: recipe.serves,
        cookingTime: recipe.cookingTime,
        preheat: recipe.preheat,
        ...(imageUrl ? { imageUrl } : {}),
      })
      .where(eq(recipes.id, recipeId));
    await replaceParts(database, recipeId, recipe);
    await assignRecipeCategories(database, access.familyId, recipeId, recipe.categories);
  });
}

export async function deleteRecipe(db: AppDatabase, actorId: string, recipeId: string): Promise<{ imageUrl: string | null }> {
  const access = await requireFamilyAccess(db, actorId, recipeId);
  const rows = await db
    .select({ imageUrl: recipes.imageUrl })
    .from(recipes)
    .where(eq(recipes.id, recipeId))
    .limit(1);
  const existing = rows[0];
  if (!existing) throw new NotFoundError("We couldn't find that recipe.");
  if (!canDeleteRecipe({ id: actorId }, access)) {
    throw new AuthzError("Only the cook who wrote this recipe, or someone they invited, can delete it.");
  }

  await db.delete(recipes).where(eq(recipes.id, recipeId));
  return { imageUrl: existing.imageUrl };
}

export async function inviteCollaborator(
  db: AppDatabase,
  actorId: string,
  recipeId: string,
  email: string,
): Promise<void> {
  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) throw new DomainError("Enter a valid email address.");

  const access = await requireFamilyAccess(db, actorId, recipeId);
  if (!canManageCollaborators({ id: actorId }, access)) {
    throw new AuthzError("Only the person who wrote this recipe can invite editors.");
  }

  const members = await db
    .select({ id: users.id, familyId: users.familyId })
    .from(users)
    .where(eq(users.email, parsedEmail.data))
    .limit(1);
  const member = members[0];
  if (!member || member.familyId !== access.familyId) {
    throw new DomainError("Nobody in this family cookbook uses that email yet. They need to join with the family code first.");
  }
  if (member.id === access.authorId) {
    throw new DomainError("The author can already edit this recipe.");
  }
  if (access.collaboratorIds.includes(member.id)) {
    throw new DomainError("They're already an editor on this recipe.");
  }

  await db.insert(collaborators).values({
    recipeId,
    userId: member.id,
    invitedBy: actorId,
  });
}

export async function removeCollaborator(
  db: AppDatabase,
  actorId: string,
  recipeId: string,
  userId: string,
): Promise<void> {
  const access = await requireFamilyAccess(db, actorId, recipeId);
  if (!canManageCollaborators({ id: actorId }, access)) {
    throw new AuthzError("Only the person who wrote this recipe can remove editors.");
  }

  await db
    .delete(collaborators)
    .where(and(eq(collaborators.recipeId, recipeId), eq(collaborators.userId, userId)));
}
