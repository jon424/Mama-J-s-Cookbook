import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import { passwordResets } from "@/db/schema";
import { createTestDatabase } from "@/db/test-db";
import { DomainError } from "@/lib/errors";
import { createRecordingMailer, type OutboundEmail } from "@/lib/mail";
import { requestPasswordReset, resetPassword } from "@/lib/password-reset";
import { hashSessionToken, createSession, readSession } from "@/lib/sessions";
import { createUser, verifyLogin } from "@/lib/users";

const origin = "http://localhost:3000";

function tokenFrom(message: OutboundEmail): string {
  const match = message.text.match(/token=([^&\s]+)/);
  const token = match?.[1];
  if (!token) throw new Error("The reset email did not include a token.");
  return decodeURIComponent(token);
}

describe("password reset", () => {
  let db: AppDatabase;
  let close: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createTestDatabase();
    db = testDb.db;
    close = testDb.close;
    await createUser(db, {
      membership: "create",
      name: "Marjorie Hale",
      email: "mom@email.sample",
      password: "cookbook-demo",
      familyName: "Jackson Family Cookbook",
    });
  });

  afterAll(async () => {
    await close();
  });

  it("emails a link that replaces the password once and signs other sessions out", async () => {
    const family = await verifyLogin(db, "mom@email.sample", "cookbook-demo");
    if (!family) throw new Error("Demo login failed.");
    const created = await createUser(db, {
      membership: "join",
      name: "Jon",
      email: "jon@email.sample",
      password: "old-password",
      joinCode: family.joinCode,
    });
    const mailer = createRecordingMailer();

    const session = await createSession(db, created.id);
    expect(await readSession(db, session.token)).not.toBeNull();

    expect(await requestPasswordReset(db, mailer, "nobody@email.sample", origin)).toBe("absent");
    expect(mailer.sent).toHaveLength(0);

    expect(await requestPasswordReset(db, mailer, "Jon@email.sample", origin)).toBe("sent");
    const first = mailer.sent[0];
    if (!first) throw new Error("Expected a reset email.");
    expect(first.to).toBe("jon@email.sample");
    const staleToken = tokenFrom(first);

    expect(await requestPasswordReset(db, mailer, "jon@email.sample", origin)).toBe("sent");
    const latest = mailer.sent[1];
    if (!latest) throw new Error("Expected a second reset email.");
    const token = tokenFrom(latest);

    await expect(resetPassword(db, staleToken, "newer-password")).rejects.toBeInstanceOf(DomainError);
    await expect(resetPassword(db, token, "short")).rejects.toBeInstanceOf(DomainError);

    await resetPassword(db, token, "newer-password");
    expect(await verifyLogin(db, "jon@email.sample", "old-password")).toBeNull();
    expect(await verifyLogin(db, "jon@email.sample", "newer-password")).not.toBeNull();
    expect(await readSession(db, session.token)).toBeNull();
    await expect(resetPassword(db, token, "another-password")).rejects.toBeInstanceOf(DomainError);

    const expiredMail = createRecordingMailer();
    await requestPasswordReset(db, expiredMail, "jon@email.sample", origin);
    const expiredMessage = expiredMail.sent[0];
    if (!expiredMessage) throw new Error("Expected an expiry email.");
    const expiredToken = tokenFrom(expiredMessage);
    await db
      .update(passwordResets)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResets.tokenHash, hashSessionToken(expiredToken)));
    await expect(resetPassword(db, expiredToken, "newer-password-2")).rejects.toBeInstanceOf(DomainError);
    expect(await verifyLogin(db, "jon@email.sample", "newer-password")).not.toBeNull();
  });
});
