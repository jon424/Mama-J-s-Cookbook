import { and, desc, eq, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { comments, likes, recipes, users } from "@/db/schema";
import { AuthzError, DomainError, NotFoundError } from "@/lib/errors";
import { canDeleteComment, canEditComment } from "@/lib/permissions";
import { commentSchema } from "@/lib/validators";

export type RecentComment = {
  id: string;
  body: string;
  createdAt: Date;
  recipeId: string;
  recipeTitle: string;
  authorId: string;
  authorName: string;
  authorImageUrl: string | null;
};

export type RecipeComment = {
  id: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  author: {
    id: string;
    name: string;
    imageUrl: string | null;
  };
};

async function assertMemberRecipe(db: AppDatabase, actorId: string, recipeId: string): Promise<void> {
  const recipeRows = await db
    .select({ familyId: recipes.familyId })
    .from(recipes)
    .where(eq(recipes.id, recipeId))
    .limit(1);
  const recipe = recipeRows[0];
  if (!recipe) throw new NotFoundError("We couldn't find that recipe.");

  const actorRows = await db
    .select({ familyId: users.familyId })
    .from(users)
    .where(eq(users.id, actorId))
    .limit(1);
  if (actorRows[0]?.familyId !== recipe.familyId) {
    throw new NotFoundError("We couldn't find that recipe.");
  }
}

export async function listComments(db: AppDatabase, recipeId: string): Promise<RecipeComment[]> {
  const rows = await db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      authorId: users.id,
      authorName: users.name,
      authorImageUrl: users.imageUrl,
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.authorId))
    .where(eq(comments.recipeId, recipeId))
    .orderBy(comments.createdAt);

  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: { id: row.authorId, name: row.authorName, imageUrl: row.authorImageUrl },
  }));
}

export async function listRecentComments(
  db: AppDatabase,
  familyId: string,
  limit = 8,
): Promise<RecentComment[]> {
  return db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      recipeId: recipes.id,
      recipeTitle: recipes.title,
      authorId: users.id,
      authorName: users.name,
      authorImageUrl: users.imageUrl,
    })
    .from(comments)
    .innerJoin(recipes, eq(recipes.id, comments.recipeId))
    .innerJoin(users, eq(users.id, comments.authorId))
    .where(eq(recipes.familyId, familyId))
    .orderBy(desc(comments.createdAt))
    .limit(limit);
}

export async function addComment(
  db: AppDatabase,
  actorId: string,
  recipeId: string,
  body: string,
): Promise<void> {
  const parsed = commentSchema.safeParse({ body });
  if (!parsed.success) throw new DomainError("Write a comment before posting.");
  await assertMemberRecipe(db, actorId, recipeId);

  await db.insert(comments).values({
    recipeId,
    authorId: actorId,
    body: parsed.data.body,
  });
}

export async function updateComment(
  db: AppDatabase,
  actorId: string,
  commentId: string,
  body: string,
): Promise<{ recipeId: string }> {
  const parsed = commentSchema.safeParse({ body });
  if (!parsed.success) throw new DomainError("Write a comment before saving.");

  const rows = await db
    .select({ id: comments.id, authorId: comments.authorId, recipeId: comments.recipeId })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);
  const comment = rows[0];
  if (!comment) throw new NotFoundError("We couldn't find that comment.");
  await assertMemberRecipe(db, actorId, comment.recipeId);
  if (!canEditComment({ id: actorId }, comment)) {
    throw new AuthzError("You can only edit your own comments.");
  }

  await db.update(comments).set({ body: parsed.data.body }).where(eq(comments.id, commentId));
  return { recipeId: comment.recipeId };
}

export async function deleteComment(db: AppDatabase, actorId: string, commentId: string): Promise<{ recipeId: string }> {
  const rows = await db
    .select({
      id: comments.id,
      authorId: comments.authorId,
      recipeId: comments.recipeId,
      recipeAuthorId: recipes.authorId,
    })
    .from(comments)
    .innerJoin(recipes, eq(recipes.id, comments.recipeId))
    .where(eq(comments.id, commentId))
    .limit(1);
  const comment = rows[0];
  if (!comment) throw new NotFoundError("We couldn't find that comment.");
  await assertMemberRecipe(db, actorId, comment.recipeId);

  const allowed = canDeleteComment(
    { id: actorId },
    comment,
    { authorId: comment.recipeAuthorId, collaboratorIds: [] },
  );
  if (!allowed) throw new AuthzError("You can't remove that comment.");

  await db.delete(comments).where(eq(comments.id, commentId));
  return { recipeId: comment.recipeId };
}

export async function toggleLike(db: AppDatabase, actorId: string, recipeId: string): Promise<boolean> {
  await assertMemberRecipe(db, actorId, recipeId);

  const existing = await db
    .select({ userId: likes.userId })
    .from(likes)
    .where(and(eq(likes.recipeId, recipeId), eq(likes.userId, actorId)))
    .limit(1);

  if (existing[0]) {
    await db.delete(likes).where(and(eq(likes.recipeId, recipeId), eq(likes.userId, actorId)));
    return false;
  }

  await db.insert(likes).values({ recipeId, userId: actorId });
  return true;
}

export async function likeState(
  db: AppDatabase,
  recipeId: string,
  viewerId: string | null,
): Promise<{ count: number; liked: boolean }> {
  const counts = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(likes)
    .where(eq(likes.recipeId, recipeId));
  const count = Number(counts[0]?.value ?? 0);
  if (!viewerId) return { count, liked: false };

  const mine = await db
    .select({ userId: likes.userId })
    .from(likes)
    .where(and(eq(likes.recipeId, recipeId), eq(likes.userId, viewerId)))
    .limit(1);
  return { count, liked: Boolean(mine[0]) };
}
