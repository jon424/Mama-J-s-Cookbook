import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { Page } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { resolveMailDelivery } from "@/lib/mail";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) redirect("/recipes");

  return (
    <Page narrow>
      <Card>
        <CardHeader>
          <CardTitle>Forgot password</CardTitle>
          <p className="text-sm text-muted-foreground">
            Enter the email you use to sign in. If it belongs to an account, we&apos;ll send a link to choose a new password.
          </p>
        </CardHeader>
        <CardContent>
          <ForgotPasswordForm delivery={resolveMailDelivery().mode} />
        </CardContent>
      </Card>
    </Page>
  );
}
