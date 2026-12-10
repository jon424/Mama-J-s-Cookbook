import type { Metadata } from "next";
import { Page } from "@/components/page";
import { PasswordForm, ProfileForm } from "@/components/profile-forms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <Page className="max-w-2xl space-y-6">
      <h1 className="font-serif text-5xl tracking-tight">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </CardHeader>
        <CardContent>
          <ProfileForm name={user.name} bio={user.bio} imageUrl={user.imageUrl} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>
    </Page>
  );
}
