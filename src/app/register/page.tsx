import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth-forms";
import { Page } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Join" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/recipes");

  return (
    <Page narrow>
      <Card>
        <CardHeader>
          <CardTitle>Take a seat</CardTitle>
          <p className="text-sm text-muted-foreground">
            Start a family cookbook, or join one with the code from someone already in it.
          </p>
        </CardHeader>
        <CardContent>
          <RegisterForm />
        </CardContent>
      </Card>
    </Page>
  );
}
