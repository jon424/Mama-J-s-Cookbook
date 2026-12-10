"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { getDb } from "@/db";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth";
import { actionFailure, issuesToFieldErrors, type ActionState } from "@/lib/action-state";
import { safeNext } from "@/lib/paths";
import { appOrigin, resolveMailDelivery, welcomeMessage } from "@/lib/mail";
import { requestPasswordReset, resetPassword } from "@/lib/password-reset";
import { createUser, verifyLogin } from "@/lib/users";
import { emailSchema, loginSchema, passwordSchema, registerSchema } from "@/lib/validators";

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    membership: formData.get("membership"),
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    familyName: formData.get("familyName"),
    joinCode: formData.get("joinCode"),
  });
  if (!parsed.success) {
    return { error: "Check the form and try again.", fieldErrors: issuesToFieldErrors(parsed.error) };
  }

  try {
    const user = await createUser(await getDb(), parsed.data);
    const delivery = resolveMailDelivery();
    if (delivery.mailer) {
      try {
        await delivery.mailer.send(welcomeMessage(user, appOrigin()));
      } catch (error) {
        console.error("Welcome email failed.", error);
      }
    }
    await setSessionCookie(user.id);
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }

  redirect("/recipes");
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Check the form and try again.", fieldErrors: issuesToFieldErrors(parsed.error) };
  }

  const user = await verifyLogin(await getDb(), parsed.data.email, parsed.data.password);
  if (!user) return { error: "That email and password don't match." };

  await setSessionCookie(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { error: "Check the form and try again.", fieldErrors: issuesToFieldErrors(parsed.error) };
  }

  const delivery = resolveMailDelivery();
  if (!delivery.mailer) {
    return { error: "Password reset email isn't set up on this server yet." };
  }

  try {
    await requestPasswordReset(await getDb(), delivery.mailer, parsed.data, appOrigin());
  } catch (error) {
    unstable_rethrow(error);
    console.error("Password reset email failed.", error);
    return { error: "We couldn't send that email. Try again in a minute." };
  }

  if (delivery.mode === "outbox") {
    return {
      message:
        "If that email belongs to an account, the reset message was saved in data/outbox on this computer. Add SMTP settings to send it to the inbox.",
    };
  }
  return { message: "If that email belongs to an account, we sent a link to choose a new password." };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = passwordSchema.safeParse(formData.get("password"));
  if (!parsed.success) {
    return { error: "Check the form and try again.", fieldErrors: issuesToFieldErrors(parsed.error) };
  }

  const token = formData.get("token");
  try {
    await resetPassword(await getDb(), typeof token === "string" ? token : "", parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    const failure = actionFailure(error);
    if (failure) return failure;
    throw error;
  }

  redirect("/login?reset=1");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/");
}
