import type { Metadata } from "next";
import { createRecipeAction } from "@/app/actions/recipes";
import { Page } from "@/components/page";
import { RecipeForm } from "@/components/recipe-form";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { listCategories } from "@/lib/categories";

export const metadata: Metadata = { title: "New recipe" };

export default async function NewRecipePage() {
  const user = await requireUser();
  const categories = await listCategories(await getDb(), user.familyId);
  return (
    <Page className="max-w-3xl">
      <h1 className="mb-2 font-serif text-5xl tracking-tight">New recipe</h1>
      <p className="mb-8 text-muted-foreground">You will be the only editor until you invite someone.</p>
      <RecipeForm action={createRecipeAction} categories={categories.map((category) => category.name)} submitLabel="Save recipe" />
    </Page>
  );
}
