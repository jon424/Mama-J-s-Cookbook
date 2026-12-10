import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { UserAvatar } from "@/components/user-avatar";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { listFamily } from "@/lib/users";

export const metadata: Metadata = { title: "Family" };

export default async function FamilyPage() {
  const user = await requireUser();
  const people = await listFamily(await getDb(), user.familyId);

  return (
    <Page>
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Family</p>
      <h1 className="mt-2 font-serif text-5xl tracking-tight">{user.familyName}</h1>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Everyone below can read this cookbook. Share the family code so the rest of the family can join. Editing a recipe still belongs to the person who wrote it, and to the cooks they invite.
      </p>
      <p className="mt-4 text-sm">
        Family code{" "}
        <span data-testid="family-code" className="rounded-lg bg-secondary px-2 py-1 font-mono font-semibold tracking-widest">
          {user.joinCode}
        </span>
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {people.map((person) => (
          <li key={person.id}>
            <Link href={`/family/${person.id}`} className="flex gap-4 rounded-2xl border border-border bg-card p-4 hover:bg-secondary/50">
              <UserAvatar name={person.name} imageUrl={person.imageUrl} className="size-14 text-base" />
              <span>
                <span className="block font-serif text-2xl">{person.name}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {person.recipeCount} {person.recipeCount === 1 ? "recipe" : "recipes"}
                </span>
                {person.bio ? <span className="mt-2 block text-sm">{person.bio}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
