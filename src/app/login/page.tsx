import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { Page } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/paths";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/recipes");
  const params = await searchParams;

  return (
    <Page narrow>
      <Card>
        <CardHeader>
          <CardTitle>Welcome back</CardTitle>
          <p className="text-sm text-muted-foreground">Sign in to Mama J&apos;s Cookbook.</p>
        </CardHeader>
        <CardContent>
          {params.reset === "1" ? (
            <p role="status" className="mb-4 rounded-xl bg-secondary px-3 py-2 text-sm">
              Password updated. Sign in with the new one.
            </p>
          ) : null}
          <LoginForm next={safeNext(params.next)} />
        </CardContent>
      </Card>
    </Page>
  );
}
