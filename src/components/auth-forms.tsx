"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialActionState } from "@/lib/action-state";

function Alert({ error, message }: { error?: string; message?: string }) {
  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-secondary px-3 py-2 text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (!message) return null;
  return (
    <p role="status" className="rounded-xl bg-secondary px-3 py-2 text-sm">
      {message}
    </p>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, initialActionState);
  const [showPassword, setShowPassword] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Alert error={state.error} />
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-sm font-semibold text-primary">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className="pr-11"
          />
          <button
            type="button"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((current) => !current)}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-sm text-muted-foreground">
        New to the family book?{" "}
        <Link href="/register" className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initialActionState);
  const [membership, setMembership] = useState<"create" | "join">("create");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="membership" value={membership} />
      <Alert error={state.error} />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant={membership === "create" ? "default" : "outline"} onClick={() => setMembership("create")}>
          Start a cookbook
        </Button>
        <Button type="button" variant={membership === "join" ? "default" : "outline"} onClick={() => setMembership("join")}>
          Join with a code
        </Button>
      </div>
      {membership === "create" ? (
        <div className="space-y-2">
          <Label htmlFor="familyName">Family cookbook</Label>
          <Input id="familyName" name="familyName" required placeholder="Jackson Family Cookbook" />
          {state.fieldErrors?.familyName?.[0] ? (
            <p className="text-sm text-destructive">{state.fieldErrors.familyName[0]}</p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="joinCode">Family code</Label>
          <Input id="joinCode" name="joinCode" required placeholder="Ask someone in the family" autoCapitalize="characters" />
          {state.fieldErrors?.joinCode?.[0] ? (
            <p className="text-sm text-destructive">{state.fieldErrors.joinCode[0]}</p>
          ) : null}
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="name">Your name</Label>
        <Input id="name" name="name" autoComplete="name" required placeholder="Jon" />
        {state.fieldErrors?.name?.[0] ? <p className="text-sm text-destructive">{state.fieldErrors.name[0]}</p> : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
        <p className="text-xs text-muted-foreground">We&apos;ll send a short welcome to this address.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating your place…" : membership === "create" ? "Start the cookbook" : "Join the family"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ delivery }: { delivery: "smtp" | "outbox" | "unconfigured" }) {
  const [state, action, pending] = useActionState(forgotPasswordAction, initialActionState);
  return (
    <form action={action} className="space-y-4">
      <Alert error={state.error} message={state.message} />
      {delivery === "unconfigured" ? (
        <p className="text-sm text-muted-foreground">
          This server does not have SMTP settings yet, so it cannot deliver a reset email.
        </p>
      ) : null}
      {delivery === "outbox" ? (
        <p className="text-sm text-muted-foreground">
          SMTP is not configured, so a local copy of the email is saved in data/outbox until you add mail settings.
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <Button type="submit" className="w-full" disabled={pending || delivery === "unconfigured"}>
        {pending ? "Sending…" : "Email me a reset link"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initialActionState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Alert error={state.error} />
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        {state.fieldErrors?.password?.[0] ? (
          <p className="text-sm text-destructive">{state.fieldErrors.password[0]}</p>
        ) : null}
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save the new password"}
      </Button>
    </form>
  );
}
