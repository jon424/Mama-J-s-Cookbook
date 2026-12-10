"use client";

import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Page narrow>
      <h1 className="font-serif text-5xl">Something spilled</h1>
      <p className="mt-3 text-muted-foreground">The page didn&apos;t finish loading. You can try it again.</p>
      <Button className="mt-6" onClick={() => reset()}>
        Try again
      </Button>
    </Page>
  );
}
