import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { RecipeCard } from "@/components/recipe-card";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatWhen } from "@/lib/format";
import { listCategories } from "@/lib/categories";
import { listRecipes } from "@/lib/recipes";
import { listRecentComments } from "@/lib/social";

export const metadata: Metadata = { title: "Recipes" };

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const category = params.category?.trim() ?? "";
  const db = await getDb();
  const [recipes, chatter, categories] = await Promise.all([
    listRecipes(db, { familyId: user.familyId, search: query, category }),
    listRecentComments(db, user.familyId, 6),
    listCategories(db, user.familyId),
  ]);

  return (
    <Page>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-5xl tracking-tight">{user.familyName}</h1>
          <p className="mt-2 text-muted-foreground">Recipes in this family cookbook, newest first.</p>
        </div>
        <Button asChild>
          <Link href="/recipes/new">New recipe</Link>
        </Button>
      </div>
      <form action="/recipes" className="mb-4 flex gap-2">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <Input name="q" defaultValue={query} placeholder="Search recipe names" aria-label="Search recipes" />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      <div className="mb-8 flex flex-wrap gap-2">
        <Link
          href={query ? `/recipes?q=${encodeURIComponent(query)}` : "/recipes"}
          className={`rounded-full border px-3 py-1 text-sm font-semibold ${category ? "border-border bg-card" : "border-primary bg-primary text-primary-foreground"}`}
        >
          All
        </Link>
        {categories.map((item) => {
          const active = item.name.toLowerCase() === category.toLowerCase();
          const href = active
            ? query
              ? `/recipes?q=${encodeURIComponent(query)}`
              : "/recipes"
            : `/recipes?category=${encodeURIComponent(item.name)}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
          return (
            <Link
              key={item.id}
              href={href}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
            >
              {item.name}
            </Link>
          );
        })}
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section>
          {recipes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <h2 className="font-serif text-3xl">{query || category ? "Nothing matches that search" : "The book is still blank"}</h2>
              <p className="mx-auto mt-2 max-w-md text-muted-foreground">
                {query || category
                  ? "Try a shorter word, or clear the search and browse."
                  : "Add the first recipe your family still makes."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {recipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          )}
        </section>
        <aside className="no-print rounded-2xl border border-border bg-card p-4">
          <h2 className="font-serif text-2xl">Kitchen table</h2>
          <p className="mt-1 text-sm text-muted-foreground">Recent notes on the recipes.</p>
          <ul className="mt-4 space-y-4">
            {chatter.length === 0 ? (
              <li className="text-sm text-muted-foreground">No comments yet.</li>
            ) : (
              chatter.map((note) => (
                <li key={note.id}>
                  <Link href={`/recipes/${note.recipeId}`} className="block rounded-xl px-1 py-1 hover:bg-secondary">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <UserAvatar name={note.authorName} imageUrl={note.authorImageUrl} className="size-6 text-[10px]" />
                      {note.authorName}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">{note.body}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      on {note.recipeTitle} · {formatWhen(note.createdAt)}
                    </span>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </aside>
      </div>
    </Page>
  );
}
