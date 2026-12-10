"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { actionFailure, type ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { addComment, deleteComment, toggleLike, updateComment } from "@/lib/social";
import { parseCommentForm } from "@/lib/validators";

async function requireMember() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function addCommentAction(
  recipeId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireMember();
  const parsed = parseCommentForm(formData);
  if (!parsed.ok) return parsed;
  try {
    await addComment(await getDb(), user.id, recipeId, parsed.data.body);
    revalidatePath(`/recipes/${recipeId}`);
    revalidatePath("/recipes");
    return {};
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }
}

export async function updateCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireMember();
  const commentId = z.uuid().safeParse(formData.get("commentId"));
  if (!commentId.success) return { error: "We couldn't find that comment." };
  const parsed = parseCommentForm(formData);
  if (!parsed.ok) return parsed;

  try {
    const updated = await updateComment(await getDb(), user.id, commentId.data, parsed.data.body);
    revalidatePath(`/recipes/${updated.recipeId}`);
    return {};
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }
}

export async function deleteCommentAction(formData: FormData): Promise<void> {
  const user = await requireMember();
  const commentId = z.uuid().safeParse(formData.get("commentId"));
  if (!commentId.success) return;
  const removed = await deleteComment(await getDb(), user.id, commentId.data);
  revalidatePath(`/recipes/${removed.recipeId}`);
  revalidatePath("/recipes");
}

export async function toggleLikeAction(recipeId: string): Promise<void> {
  const user = await requireMember();
  await toggleLike(await getDb(), user.id, recipeId);
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/recipes");
}
