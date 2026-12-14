"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { getDb } from "@/db";
import { actionFailure, issuesToFieldErrors, type ActionState } from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth";
import { changePassword, updateProfile } from "@/lib/users";
import { deleteImageFile, fileFromForm, saveImage } from "@/lib/uploads";
import { passwordChangeSchema, profileSchema } from "@/lib/validators";

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings");

  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    bio: formData.get("bio"),
  });
  if (!parsed.success) {
    return { error: "Check your profile and try again.", fieldErrors: issuesToFieldErrors(parsed.error) };
  }

  let imageUrl: string | undefined;
  const db = await getDb();
  try {
    const file = fileFromForm(formData, "avatar");
    if (file) imageUrl = await saveImage(db, file);
    await updateProfile(db, user.id, parsed.data, imageUrl);
    if (imageUrl && user.imageUrl) await deleteImageFile(db, user.imageUrl);
    revalidatePath("/settings");
    revalidatePath(`/family/${user.id}`);
    revalidatePath("/family");
    revalidatePath("/recipes");
    return {};
  } catch (error) {
    unstable_rethrow(error);
    if (imageUrl) await deleteImageFile(db, imageUrl);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings");

  const parsed = passwordChangeSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) {
    return { error: "Check the passwords and try again.", fieldErrors: issuesToFieldErrors(parsed.error) };
  }

  try {
    await changePassword(await getDb(), user.id, parsed.data.currentPassword, parsed.data.newPassword);
    return {};
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }
}
