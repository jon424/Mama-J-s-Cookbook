import { and, eq, inArray, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { categories, recipeCategories } from "@/db/schema";
import { isUniqueViolation } from "@/lib/errors";

export const DEFAULT_CATEGORIES = [
  "appetizers",
  "soups/salads",
  "vegetables",
  "meat/poultry",
  "seafood",
  "baked goods",
  "desserts",
  "beverages",
  "holiday favorites",
] as const;

export type RecipeCategory = {
  id: string;
  name: string;
  isDefault: boolean;
};

export async function ensureDefaultCategories(db: AppDatabase, familyId: string): Promise<void> {
  const existing = await db
    .select({ name: categories.name })
    .from(categories)
    .where(eq(categories.familyId, familyId));
  const have = new Set(existing.map((row) => row.name.toLowerCase()));
  const missing = DEFAULT_CATEGORIES.filter((name) => !have.has(name));
  if (missing.length === 0) return;
  await db.insert(categories).values(missing.map((name) => ({ familyId, name, isDefault: true })));
}

export async function listCategories(db: AppDatabase, familyId: string): Promise<RecipeCategory[]> {
  await ensureDefaultCategories(db, familyId);
  const rows = await db
    .select({ id: categories.id, name: categories.name, isDefault: categories.isDefault })
    .from(categories)
    .where(eq(categories.familyId, familyId));

  return rows.sort((left, right) => {
    const leftIndex = DEFAULT_CATEGORIES.indexOf(left.name as (typeof DEFAULT_CATEGORIES)[number]);
    const rightIndex = DEFAULT_CATEGORIES.indexOf(right.name as (typeof DEFAULT_CATEGORIES)[number]);
    if (leftIndex !== -1 && rightIndex !== -1) return leftIndex - rightIndex;
    if (leftIndex !== -1) return -1;
    if (rightIndex !== -1) return 1;
    return left.name.localeCompare(right.name);
  });
}

async function categoryId(db: AppDatabase, familyId: string, name: string): Promise<string> {
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.familyId, familyId), sql`lower(${categories.name}) = ${name.toLowerCase()}`))
    .limit(1);
  const existing = rows[0];
  if (existing) return existing.id;

  try {
    const inserted = await db
      .insert(categories)
      .values({ familyId, name, isDefault: false })
      .returning({ id: categories.id });
    const created = inserted[0];
    if (!created) throw new Error("Category insert failed.");
    return created.id;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const again = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.familyId, familyId), sql`lower(${categories.name}) = ${name.toLowerCase()}`))
      .limit(1);
    const found = again[0];
    if (!found) throw error;
    return found.id;
  }
}

export async function assignRecipeCategories(
  db: AppDatabase,
  familyId: string,
  recipeId: string,
  names: readonly string[],
): Promise<void> {
  await ensureDefaultCategories(db, familyId);
  const ids: string[] = [];
  for (const name of names) {
    const id = await categoryId(db, familyId, name);
    if (!ids.includes(id)) ids.push(id);
  }

  await db.delete(recipeCategories).where(eq(recipeCategories.recipeId, recipeId));
  if (ids.length > 0) {
    await db.insert(recipeCategories).values(ids.map((categoryId) => ({ recipeId, categoryId })));
  }
}

export async function categoriesForRecipes(
  db: AppDatabase,
  recipeIds: readonly string[],
): Promise<Map<string, string[]>> {
  const grouped = new Map<string, string[]>();
  if (recipeIds.length === 0) return grouped;

  const rows = await db
    .select({ recipeId: recipeCategories.recipeId, name: categories.name })
    .from(recipeCategories)
    .innerJoin(categories, eq(categories.id, recipeCategories.categoryId))
    .where(inArray(recipeCategories.recipeId, [...recipeIds]));

  for (const row of rows) {
    const names = grouped.get(row.recipeId) ?? [];
    names.push(row.name);
    grouped.set(row.recipeId, names);
  }
  for (const names of grouped.values()) {
    names.sort((left, right) => {
      const leftIndex = DEFAULT_CATEGORIES.indexOf(left as (typeof DEFAULT_CATEGORIES)[number]);
      const rightIndex = DEFAULT_CATEGORIES.indexOf(right as (typeof DEFAULT_CATEGORIES)[number]);
      if (leftIndex !== -1 && rightIndex !== -1) return leftIndex - rightIndex;
      if (leftIndex !== -1) return -1;
      if (rightIndex !== -1) return 1;
      return left.localeCompare(right);
    });
  }
  return grouped;
}
