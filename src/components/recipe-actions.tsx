"use client";

import { useEffect } from "react";
import { Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ href }: { href: string }) {
  const printHref = href.includes("?") ? `${href}&print=1` : `${href}?print=1`;
  return (
    <Button variant="outline" size="sm" className="no-print" asChild>
      <a href={printHref} target="_blank" rel="noopener noreferrer">
        <Printer />
        Print
      </a>
    </Button>
  );
}

export function PrintOnLoad() {
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("print");
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    window.print();
  }, []);
  return null;
}

export function DeleteRecipeButton({ action }: { action: (formData: FormData) => Promise<void> }) {
  return (
    <form
      action={action}
      className="no-print"
      onSubmit={(event) => {
        if (!window.confirm("Delete this recipe permanently?")) event.preventDefault();
      }}
    >
      <Button type="submit" variant="destructive" size="sm">
        <Trash2 />
        Delete
      </Button>
    </form>
  );
}
