import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateRecipeAction } from "@/app/actions/recipes";
import { Page } from "@/components/page";
import { RecipeForm } from "@/components/recipe-form";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { canEditRecipe } from "@/lib/permissions";
import { listCategories } from "@/lib/categories";
import { toRecipeForm } from "@/lib/recipe-form";
import { getRecipe } from "@/lib/recipes";

export const metadata: Metadata = { title: "Edit recipe" };

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  const recipe = await getRecipe(db, id, user.familyId);
  if (!recipe) notFound();

  if (!canEditRecipe({ id: user.id }, recipe.access)) {
    return (
      <Page narrow>
        <h1 className="font-serif text-4xl">This recipe is locked</h1>
        <p className="mt-3 text-muted-foreground">
          Only {recipe.author.name}, or someone they invite, can change it.
        </p>
        <Link href={`/recipes/${recipe.id}`} className="mt-6 inline-block font-semibold text-primary">
          Back to the recipe
        </Link>
      </Page>
    );
  }

  return (
    <Page className="max-w-3xl">
      <h1 className="mb-8 font-serif text-5xl tracking-tight">Edit {recipe.title}</h1>
      <RecipeForm
        action={updateRecipeAction.bind(null, recipe.id)}
        initial={toRecipeForm(recipe)}
        categories={(await listCategories(db, user.familyId)).map((category) => category.name)}
        submitLabel="Save changes"
        currentImageUrl={recipe.imageUrl}
      />
    </Page>
  );
}
