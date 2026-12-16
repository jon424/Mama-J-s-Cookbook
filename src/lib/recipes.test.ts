import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import { createTestDatabase } from "@/db/test-db";
import { DEFAULT_CATEGORIES, listCategories } from "@/lib/categories";
import { collaborators } from "@/db/schema";
import { AuthzError, DomainError, NotFoundError } from "@/lib/errors";
import type { RecipeInput } from "@/lib/validators";
import {
  countRecipes,
  createRecipe,
  deleteRecipe,
  getRecipe,
  inviteCollaborator,
  listRecipes,
  removeCollaborator,
  updateRecipe,
} from "@/lib/recipes";
import { addComment, deleteComment, toggleLike, updateComment } from "@/lib/social";
import type { SessionUser } from "@/lib/types";
import { createUser } from "@/lib/users";

const password = "hearth-demo";

async function expectDatabaseRejection(pending: Promise<unknown>, pattern: RegExp) {
  try {
    await pending;
  } catch (error) {
    const chunks: string[] = [];
    const seen = new Set<unknown>();
    let current: unknown = error;
    while (current && typeof current === "object" && !seen.has(current)) {
      seen.add(current);
      if ("message" in current && typeof current.message === "string") chunks.push(current.message);
      current = "cause" in current ? current.cause : undefined;
    }
    expect(chunks.join("\n")).toMatch(pattern);
    return;
  }
  throw new Error("Expected the database to reject that write.");
}

function sample(title: string): RecipeInput {
  return {
    title,
    serves: "6",
    cookingTime: "90 min",
    preheat: "350°F",
    categories: ["meat/poultry"],
    ingredients: [{ amount: "2", unit: "tbsp", name: "olive oil", note: "" }],
    steps: [{ body: "Warm the oil in a heavy pot." }],
  };
}

describe("recipe access", () => {
  let db: AppDatabase;
  let close: () => Promise<void>;
  let mom: SessionUser;
  let alex: SessionUser;
  let sam: SessionUser;

  beforeAll(async () => {
    const ctx = await createTestDatabase();
    db = ctx.db;
    close = ctx.close;
    mom = await createUser(db, {
      membership: "create",
      name: "Marjorie Hale",
      email: "mom@email.sample",
      password,
      familyName: "Jackson Family Cookbook",
    });
    alex = await createUser(db, {
      membership: "join",
      name: "Alex Hale",
      email: "alex@email.sample",
      password,
      joinCode: mom.joinCode,
    });
    sam = await createUser(db, {
      membership: "join",
      name: "Sam Hale",
      email: "sam@email.sample",
      password,
      joinCode: mom.joinCode,
    });
  });

  afterAll(async () => {
    await close();
  });

  it("enforces who may edit, delete, invite, comment, and like", async () => {
    const created = await createRecipe(db, mom.id, sample("Sunday gravy"), null);

    const outsider = await createUser(db, {
      membership: "create",
      name: "Neighbor",
      email: "neighbor@example.com",
      password,
      familyName: "Neighbor Cookbook",
    });
    await expect(updateRecipe(db, outsider.id, created.id, sample("Stolen gravy"))).rejects.toBeInstanceOf(NotFoundError);
    expect(await getRecipe(db, created.id, outsider.familyId)).toBeNull();
    expect(await listRecipes(db, { familyId: outsider.familyId })).toEqual([]);

    await expect(updateRecipe(db, sam.id, created.id, sample("Stolen gravy"))).rejects.toBeInstanceOf(AuthzError);
    const untouched = await getRecipe(db, created.id, mom.familyId);
    expect(untouched?.title).toBe("Sunday gravy");

    await expect(inviteCollaborator(db, alex.id, created.id, sam.email)).rejects.toBeInstanceOf(AuthzError);
    await expect(inviteCollaborator(db, mom.id, created.id, "nobody@email.sample")).rejects.toBeInstanceOf(DomainError);
    await expect(inviteCollaborator(db, mom.id, created.id, mom.email)).rejects.toBeInstanceOf(DomainError);

    await inviteCollaborator(db, mom.id, created.id, alex.email);
    await updateRecipe(db, alex.id, created.id, sample("Sunday gravy"));
    const edited = await getRecipe(db, created.id, mom.familyId);
    expect(edited?.access.collaboratorIds).toContain(alex.id);

    await expectDatabaseRejection(
      db.insert(collaborators).values({ recipeId: created.id, userId: mom.id, invitedBy: mom.id }),
      /author/i,
    );
    await expectDatabaseRejection(
      db.insert(collaborators).values({ recipeId: created.id, userId: sam.id, invitedBy: alex.id }),
      /creator/i,
    );

    await addComment(db, sam.id, created.id, "Double the garlic.");
    const found = await listRecipes(db, { familyId: mom.familyId, search: "gravy" });
    expect(found.some((recipe) => recipe.id === created.id)).toBe(true);

    const listed = await listRecipes(db, { familyId: mom.familyId });
    const card = listed.find((recipe) => recipe.id === created.id);
    expect(card?.commentCount).toBe(1);

    expect(await toggleLike(db, sam.id, created.id)).toBe(true);
    expect(await toggleLike(db, sam.id, created.id)).toBe(false);

    const commentId = (await import("@/lib/social")).listComments(db, created.id).then((rows) => rows[0]?.id);
    const id = await commentId;
    if (!id) throw new Error("expected a comment");
    await expect(updateComment(db, alex.id, id, "Nope.")).rejects.toBeInstanceOf(AuthzError);
    await updateComment(db, sam.id, id, "Double the garlic next Christmas.");
    await expect(deleteComment(db, alex.id, id)).rejects.toBeInstanceOf(AuthzError);
    await deleteComment(db, mom.id, id);

    await removeCollaborator(db, mom.id, created.id, alex.id);
    await expect(updateRecipe(db, alex.id, created.id, sample("After removal"))).rejects.toBeInstanceOf(AuthzError);

    await inviteCollaborator(db, mom.id, created.id, alex.email);
    await deleteRecipe(db, alex.id, created.id);
    expect(await getRecipe(db, created.id, mom.familyId)).toBeNull();
  });

  it("keeps the default categories and one the family adds", async () => {
    const created = await createRecipe(
      db,
      mom.id,
      { ...sample("Chili night"), categories: ["meat/poultry", "Sunday supper"] },
      null,
    );
    const recipe = await getRecipe(db, created.id, mom.familyId);
    expect(recipe?.categories).toEqual(["meat/poultry", "Sunday supper"]);
    expect(recipe?.serves).toBe("6");
    expect(recipe?.preheat).toBe("350°F");

    const names = (await listCategories(db, mom.familyId)).map((category) => category.name);
    expect(names.slice(0, DEFAULT_CATEGORIES.length)).toEqual([...DEFAULT_CATEGORIES]);
    expect(names).toContain("Sunday supper");

    const filtered = await listRecipes(db, { familyId: mom.familyId, category: "sunday supper" });
    expect(filtered.map((item) => item.title)).toContain("Chili night");
  });

  it("returns one page of recipes at a time", async () => {
    await createRecipe(db, mom.id, sample("Page one stew"), null);
    await createRecipe(db, mom.id, sample("Page two stew"), null);
    const total = await countRecipes(db, { familyId: mom.familyId, search: "stew" });
    const first = await listRecipes(db, { familyId: mom.familyId, search: "stew", limit: 1, offset: 0 });
    const second = await listRecipes(db, { familyId: mom.familyId, search: "stew", limit: 1, offset: 1 });
    expect(total).toBe(2);
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(first[0]?.id).not.toBe(second[0]?.id);
  });

  it("rejects a duplicate email", async () => {
    await expect(
      createUser(db, {
        membership: "create",
        name: "Other Mom",
        email: "mom@email.sample",
        password,
        familyName: "Another Cookbook",
      }),
    ).rejects.toBeInstanceOf(DomainError);
  });
});
