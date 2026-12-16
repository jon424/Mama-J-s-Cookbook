"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { getDb } from "@/db";
import { actionFailure, type ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import {
  createRecipe,
  deleteRecipe,
  getRecipe,
  inviteCollaborator,
  removeCollaborator,
  updateRecipe,
} from "@/lib/recipes";
import { deleteImageFile, fileFromForm, saveImage } from "@/lib/uploads";
import { parseRecipeForm, recipeValuesFromForm } from "@/lib/validators";
import type { RecipeFormValues } from "@/lib/recipe-form";
import { z } from "zod";

async function requireMember() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

type RecipeActionState = ActionState & { values?: RecipeFormValues };

export async function createRecipeAction(_prev: ActionState, formData: FormData): Promise<RecipeActionState> {
  const user = await requireMember();
  const values = recipeValuesFromForm(formData);
  const parsed = parseRecipeForm(formData);
  if (!parsed.ok) return { error: parsed.error, fieldErrors: parsed.fieldErrors, values };

  let imageUrl: string | null = null;
  const db = await getDb();
  try {
    const file = fileFromForm(formData, "image");
    if (file) imageUrl = await saveImage(db, file);
    const created = await createRecipe(db, user.id, parsed.data, imageUrl);
    revalidatePath("/recipes");
    redirect(`/recipes/${created.id}`);
  } catch (error) {
    unstable_rethrow(error);
    if (imageUrl) await deleteImageFile(db, imageUrl);
    const failure = actionFailure(error);
    if (failure) return { ...failure, values };
    throw error;
  }
}

export async function updateRecipeAction(
  recipeId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<RecipeActionState> {
  const user = await requireMember();
  const values = recipeValuesFromForm(formData);
  const parsed = parseRecipeForm(formData);
  if (!parsed.ok) return { error: parsed.error, fieldErrors: parsed.fieldErrors, values };

  const db = await getDb();
  const existing = await getRecipe(db, recipeId, user.familyId);
  if (!existing) return { error: "We couldn't find that recipe.", values };

  let imageUrl: string | undefined;
  try {
    const file = fileFromForm(formData, "image");
    if (file) imageUrl = await saveImage(db, file);
    await updateRecipe(db, user.id, recipeId, parsed.data, imageUrl);
    if (imageUrl && existing.imageUrl && existing.imageUrl !== imageUrl) {
      await deleteImageFile(db, existing.imageUrl);
    }
    revalidatePath("/recipes");
    revalidatePath(`/recipes/${recipeId}`);
    redirect(`/recipes/${recipeId}`);
  } catch (error) {
    unstable_rethrow(error);
    if (imageUrl) await deleteImageFile(db, imageUrl);
    const failure = actionFailure(error);
    if (failure) return { ...failure, values };
    throw error;
  }
}

export async function deleteRecipeAction(recipeId: string): Promise<void> {
  const user = await requireMember();
  try {
    const db = await getDb();
    const removed = await deleteRecipe(db, user.id, recipeId);
    await deleteImageFile(db, removed.imageUrl);
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) redirect(`/recipes/${recipeId}`);
    throw error;
  }
  revalidatePath("/recipes");
  redirect("/recipes");
}

export async function inviteCollaboratorAction(
  recipeId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireMember();
  const email = formData.get("email");
  try {
    await inviteCollaborator(await getDb(), user.id, recipeId, typeof email === "string" ? email : "");
    revalidatePath(`/recipes/${recipeId}`);
    return {};
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }
}

export async function removeCollaboratorAction(recipeId: string, formData: FormData): Promise<void> {
  const user = await requireMember();
  const parsed = z.uuid().safeParse(formData.get("userId"));
  if (!parsed.success) return;
  await removeCollaborator(await getDb(), user.id, recipeId, parsed.data);
  revalidatePath(`/recipes/${recipeId}`);
}
