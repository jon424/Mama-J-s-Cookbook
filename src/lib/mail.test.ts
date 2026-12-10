import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createOutboxMailer, passwordResetMessage, resolveMailDelivery, welcomeMessage } from "@/lib/mail";

describe("account email", () => {
  it("writes a welcome and a one-hour reset link", () => {
    const welcome = welcomeMessage(
      { name: "Marjorie Hale", email: "mom@email.sample", familyName: "Jackson Family Cookbook" },
      "http://localhost:3000",
    );
    expect(welcome.to).toBe("mom@email.sample");
    expect(welcome.subject).toBe("Welcome to Mama J's Cookbook");
    expect(welcome.text).toContain("Jackson Family Cookbook");
    expect(welcome.text).toContain("http://localhost:3000/login");

    const reset = passwordResetMessage(
      { name: "Marjorie Hale", email: "mom@email.sample" },
      "http://localhost:3000",
      "reset-token",
    );
    expect(reset.text).toContain("http://localhost:3000/reset-password?token=reset-token");
    expect(reset.text).toContain("one hour");
    expect(reset.text).not.toContain("cookbook-demo");
  });

  it("sends through SMTP only when a host and from address are set", () => {
    expect(resolveMailDelivery({ NODE_ENV: "production" }).mode).toBe("unconfigured");
    expect(resolveMailDelivery({ NODE_ENV: "development" }).mode).toBe("outbox");
    expect(
      resolveMailDelivery({
        NODE_ENV: "production",
        SMTP_HOST: "smtp.example.com",
        EMAIL_FROM: "Mama J's Cookbook <cookbook@example.com>",
      }).mode,
    ).toBe("smtp");
  });

  it("saves a local copy when SMTP is not configured", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cookbook-mail-"));
    const mailer = createOutboxMailer(directory);
    await mailer.send(welcomeMessage({ name: "Jon", email: "jon@email.sample", familyName: "Jackson Family Cookbook" }, "http://localhost:3000"));

    const files = await readdir(directory);
    expect(files).toHaveLength(1);
    const saved = await readFile(path.join(directory, files[0] ?? ""), "utf8");
    expect(saved).toContain("To: jon@email.sample");
    expect(saved).toContain("Welcome to Mama J's Cookbook");
  });
});
