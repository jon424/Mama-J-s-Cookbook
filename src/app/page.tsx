import Link from "next/link";
import { redirect } from "next/navigation";
import { Mark } from "@/components/mark";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

const points = [
  {
    title: "One cookbook per family",
    body: "A private recipe collection just for your family. Everyone can browse, cook, and enjoy the recipes.",
  },
  {
    title: "The cook keeps the pen",
    body: "Only the person who wrote a recipe can change it — unless they invite someone else to edit.",
  },
  {
    title: "Notes stay with the dish",
    body: "Comments, loves, and profile photos live next to the recipes, not in a group text.",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) redirect("/recipes");

  return (
    <Page className="max-w-6xl">
      <section className="grid items-center gap-10 py-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-12">
        <div>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            <Mark className="size-5" />
            Mama J&apos;s Cookbook
          </p>
          <h1 className="max-w-xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
            The recipes everyone asks for. Finally in one place.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-muted-foreground">
            Mama J&apos;s Cookbook is the book your family actually cooks from. Everyone can read it. The person who wrote a recipe
            decides who else is allowed to change it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/register">Join the family</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
        <article className="rounded-[1.6rem] border border-border bg-card p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">From the book</p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-primary">meat/poultry</p>
          <h2 className="mt-2 font-serif text-4xl">Sunday gravy</h2>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Serves</dt>
              <dd className="font-semibold">8</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Cooking time</dt>
              <dd className="font-semibold">about 3 hours</dd>
            </div>
          </dl>
        </article>
      </section>
      <section className="grid gap-4 pb-8 md:grid-cols-3">
        {points.map((point) => (
          <div key={point.title} className="rounded-2xl border border-border bg-card/80 p-5">
            <h2 className="font-serif text-2xl">{point.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{point.body}</p>
          </div>
        ))}
      </section>
    </Page>
  );
}
