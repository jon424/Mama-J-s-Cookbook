import { DomainError } from "@/lib/errors";

export type ActionState = {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

export const initialActionState: ActionState = {};

export function issuesToFieldErrors(error: {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "form";
    const list = fieldErrors[key] ?? [];
    list.push(issue.message);
    fieldErrors[key] = list;
  }
  return fieldErrors;
}

export function actionFailure(error: unknown): ActionState | null {
  if (error instanceof DomainError) return { error: error.message };
  return null;
}
