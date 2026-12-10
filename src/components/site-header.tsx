import Link from "next/link";
import { Mark } from "@/components/mark";
import { UserMenu } from "@/components/user-menu";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/lib/types";

export function SiteHeader({ user }: { user: SessionUser | null }) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 sm:px-6">
        <Link href={user ? "/recipes" : "/"} className="flex items-center gap-2">
          <Mark className="text-primary" />
          <span className="leading-tight">
            <span className="block font-serif text-xl tracking-tight">Mama J&apos;s Cookbook</span>
            {user ? <span className="block text-xs font-semibold text-muted-foreground">{user.familyName}</span> : null}
          </span>
        </Link>
        {user ? (
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/recipes" className="hover:text-primary">
              Recipes
            </Link>
            <Link href="/family" className="hover:text-primary">
              Family
            </Link>
          </nav>
        ) : null}
        <div className="ml-auto">
          {user ? (
            <UserMenu user={user} />
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Join</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
