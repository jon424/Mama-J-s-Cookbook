import { z } from "zod";
import type { RecipeFormValues } from "@/lib/recipe-form";

export const emailSchema = z
  .string()
  .trim()
  .max(255, "That email is too long.")
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(200, "That password is too long.");

const accountName = z.string().trim().min(1, "Tell us your name.").max(80, "That name is too long.");

export const familyNameSchema = z
  .string()
  .trim()
  .min(1, "Name the family cookbook.")
  .max(80, "That family name is too long.");

export const joinCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^[A-Z0-9]{6,12}$/, "Enter the family code from someone in the cookbook."));

export const registerSchema = z.discriminatedUnion("membership", [
  z.object({
    membership: z.literal("create"),
    name: accountName,
    email: emailSchema,
    password: passwordSchema,
    familyName: familyNameSchema,
  }),
  z.object({
    membership: z.literal("join"),
    name: accountName,
    email: emailSchema,
    password: passwordSchema,
    joinCode: joinCodeSchema,
  }),
]);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(200),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name.").max(80, "That name is too long."),
  bio: z.string().trim().max(500, "Keep the bio under 500 characters."),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: passwordSchema,
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment.").max(2000, "That comment is too long."),
});

const ingredientSchema = z.object({
  amount: z.string().trim().max(40, "Shorten the amount."),
  unit: z.string().trim().max(40, "Shorten the unit."),
  name: z.string().trim().min(1, "Name the ingredient.").max(120, "That ingredient name is too long."),
  note: z.string().trim().max(200, "Shorten the ingredient note."),
});

const stepSchema = z.object({
  body: z.string().trim().min(1, "Write the step.").max(2000, "That step is too long."),
});

function optionalDetail(message: string) {
  return z
    .union([z.string().trim().max(40, message), z.null()])
    .transform((value) => (value && value.length > 0 ? value : null));
}

const preheatSchema = z
  .union([z.string(), z.null()])
  .transform((value) => {
    const trimmed = (value ?? "").trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d{1,3})(?:\s*°?\s*[Ff])?$/);
    return match ? `${Number(match[1])}°F` : trimmed;
  })
  .refine((value) => value === null || value.length <= 40, {
    message: "Keep the oven note under 40 characters.",
  })
  .refine(
    (value) => {
      if (value === null || !/^\d{1,3}°F$/.test(value)) return true;
      const degrees = Number(value.replace("°F", ""));
      return degrees >= 100 && degrees <= 600;
    },
    { message: "Enter an oven temperature between 100 and 600." },
  );

const categoryNameSchema = z.string().trim().min(1).max(40, "That category name is too long.");

export const recipeSchema = z.object({
  title: z.string().trim().min(1, "Give the recipe a name.").max(140, "That title is too long."),
  serves: optionalDetail("Keep serves under 40 characters."),
  cookingTime: optionalDetail("Keep the cooking time under 40 characters."),
  preheat: preheatSchema,
  categories: z.array(categoryNameSchema).max(12, "Pick up to 12 categories."),
  ingredients: z
    .array(ingredientSchema)
    .min(1, "Add at least one ingredient.")
    .max(80, "That's more ingredients than this book can hold."),
  steps: z.array(stepSchema).min(1, "Add at least one step.").max(40, "Split this into fewer steps."),
});

export type RecipeInput = z.output<typeof recipeSchema>;
export type RegisterInput = z.output<typeof registerSchema>;
export type ProfileInput = z.output<typeof profileSchema>;

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors: Record<string, string[]>; values?: RecipeFormValues };

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function readStrings(formData: FormData, key: string): string[] {
  return formData.getAll(key).map((value) => (typeof value === "string" ? value : ""));
}

function mergeFieldErrors(target: Record<string, string[]>, extra: Record<string, string[]>) {
  for (const [key, messages] of Object.entries(extra)) {
    target[key] = [...(target[key] ?? []), ...messages];
  }
}

export function recipeValuesFromForm(formData: FormData): RecipeFormValues {
  const names = readStrings(formData, "ingredientName");
  const amounts = readStrings(formData, "ingredientAmount");
  const units = readStrings(formData, "ingredientUnit");
  const notes = readStrings(formData, "ingredientNote");
  const count = Math.max(names.length, amounts.length, units.length, notes.length, 1);
  const ingredients = Array.from({ length: count }, (_, index) => ({
    amount: amounts[index] ?? "",
    unit: units[index] ?? "",
    name: names[index] ?? "",
    note: notes[index] ?? "",
  }));
  const bodies = readStrings(formData, "stepBody");
  const steps = (bodies.length > 0 ? bodies : [""]).map((body) => ({ body }));

  const categories: string[] = [];
  const seenCategories = new Set<string>();
  for (const value of [...readStrings(formData, "category"), readString(formData, "newCategory")]) {
    const name = value.trim();
    const key = name.toLowerCase();
    if (!name || seenCategories.has(key)) continue;
    seenCategories.add(key);
    categories.push(name);
  }

  return {
    title: readString(formData, "title"),
    serves: readString(formData, "serves"),
    cookingTime: readString(formData, "cookingTime"),
    preheat: readString(formData, "preheat"),
    categories,
    ingredients,
    steps,
  };
}

export function parseRecipeForm(formData: FormData): ParseResult<RecipeInput> {
  const fieldErrors: Record<string, string[]> = {};
  const entered = recipeValuesFromForm(formData);
  const ingredients = entered.ingredients.filter(
    (row) => row.amount.trim() || row.unit.trim() || row.name.trim() || row.note.trim(),
  );
  const steps = entered.steps.filter((step) => step.body.trim());

  const draft = {
    title: entered.title,
    serves: entered.serves,
    cookingTime: entered.cookingTime,
    preheat: entered.preheat,
    categories: entered.categories,
    ingredients,
    steps,
  };

  const parsed = recipeSchema.safeParse(draft);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "form";
      const list = fieldErrors[key] ?? [];
      list.push(issue.message);
      fieldErrors[key] = list;
    }
  }

  if (!parsed.success || Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Check the recipe and try again.", fieldErrors, values: entered };
  }

  return { ok: true, data: parsed.data };
}

export function parseCommentForm(formData: FormData): ParseResult<z.output<typeof commentSchema>> {
  const parsed = commentSchema.safeParse({ body: readString(formData, "body") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    mergeFieldErrors(
      fieldErrors,
      Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0] ?? "body"), [issue.message]])),
    );
    return { ok: false, error: "Check the comment and try again.", fieldErrors };
  }
  return { ok: true, data: parsed.data };
}
