import Link from "next/link";
import { Page } from "@/components/page";

export default function NotFound() {
  return (
    <Page narrow>
      <h1 className="font-serif text-5xl">That page isn&apos;t in the book</h1>
      <p className="mt-3 text-muted-foreground">The recipe or person may have been removed.</p>
      <Link href="/recipes" className="mt-6 inline-block font-semibold text-primary">
        Back to the recipes
      </Link>
    </Page>
  );
}
