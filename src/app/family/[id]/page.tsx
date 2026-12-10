import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page } from "@/components/page";
import { RecipeCard } from "@/components/recipe-card";
import { UserAvatar } from "@/components/user-avatar";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatWhen } from "@/lib/format";
import { listCollaborations, listRecipes } from "@/lib/recipes";
import { getUser } from "@/lib/users";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await requireUser();
  const { id } = await params;
  const person = await getUser(await getDb(), id, user.familyId);
  return { title: person?.name ?? "Family" };
}

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  const person = await getUser(db, id, user.familyId);
  if (!person) notFound();

  const [written, editing] = await Promise.all([
    listRecipes(db, { familyId: user.familyId, authorId: person.id }),
    listCollaborations(db, person.id),
  ]);

  return (
    <Page>
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar name={person.name} imageUrl={person.imageUrl} className="size-20 text-xl" />
        <div>
          <h1 className="font-serif text-5xl tracking-tight">{person.name}</h1>
          <p className="text-sm text-muted-foreground">Joined {formatWhen(person.createdAt)}</p>
          {person.bio ? <p className="mt-2 max-w-xl">{person.bio}</p> : null}
          {user.id === person.id ? (
            <Link href="/settings" className="mt-2 inline-block text-sm font-semibold text-primary">
              Edit profile
            </Link>
          ) : null}
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Recipes they wrote</h2>
        {written.length === 0 ? (
          <p className="mt-3 text-muted-foreground">None yet.</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {written.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Recipes they were invited to edit</h2>
        {editing.length === 0 ? (
          <p className="mt-3 text-muted-foreground">No invitations yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {editing.map((recipe) => (
              <li key={recipe.id}>
                <Link href={`/recipes/${recipe.id}`} className="font-semibold text-primary">
                  {recipe.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
