import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

export type OutboundEmail = {
  to: string;
  subject: string;
  text: string;
};

export type Mailer = {
  send(message: OutboundEmail): Promise<void>;
};

export type MailDelivery =
  | { mode: "smtp"; mailer: Mailer }
  | { mode: "outbox"; mailer: Mailer }
  | { mode: "unconfigured"; mailer: null };

export function appOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.APP_URL?.trim();
  return (configured && configured.length > 0 ? configured : "http://localhost:3000").replace(/\/$/, "");
}

export function welcomeMessage(
  account: { name: string; email: string; familyName: string },
  origin: string,
): OutboundEmail {
  return {
    to: account.email,
    subject: "Welcome to Mama J's Cookbook",
    text: [
      `Hi ${account.name},`,
      "",
      `Your account for ${account.familyName} is ready.`,
      `Sign in at ${origin}/login`,
      "",
      "If you didn't create this account, you can ignore this note.",
    ].join("\n"),
  };
}

export function passwordResetMessage(
  account: { name: string; email: string },
  origin: string,
  token: string,
): OutboundEmail {
  const link = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    to: account.email,
    subject: "Reset your Mama J's Cookbook password",
    text: [
      `Hi ${account.name},`,
      "",
      "Someone asked to choose a new password for this account.",
      "The link works once, and only for one hour:",
      link,
      "",
      "If you didn't ask for this, ignore this email. Your password will stay the same.",
    ].join("\n"),
  };
}

export function createRecordingMailer(): Mailer & { sent: OutboundEmail[] } {
  const sent: OutboundEmail[] = [];
  return {
    sent,
    async send(message) {
      sent.push(message);
    },
  };
}

export function createOutboxMailer(directory = path.join(process.cwd(), "data", "outbox")): Mailer {
  return {
    async send(message) {
      await mkdir(directory, { recursive: true });
      const name = `${Date.now()}-${randomBytes(4).toString("hex")}.txt`;
      const body = [`To: ${message.to}`, `Subject: ${message.subject}`, "", message.text, ""].join("\n");
      await writeFile(path.join(directory, name), body, "utf8");
    },
  };
}

function createSmtpMailer(env: NodeJS.ProcessEnv): Mailer {
  const host = env.SMTP_HOST?.trim() ?? "";
  const from = env.EMAIL_FROM?.trim() ?? "";
  const port = Number(env.SMTP_PORT?.trim() || "587");
  const user = env.SMTP_USER?.trim();
  const transport = nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: env.SMTP_SECURE === "true" || port === 465,
    auth: user ? { user, pass: env.SMTP_PASSWORD ?? "" } : undefined,
  });

  return {
    async send(message) {
      await transport.sendMail({
        from,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
    },
  };
}

export function resolveMailDelivery(env: NodeJS.ProcessEnv = process.env): MailDelivery {
  if (env.SMTP_HOST?.trim() && env.EMAIL_FROM?.trim()) {
    return { mode: "smtp", mailer: createSmtpMailer(env) };
  }
  if (env.NODE_ENV === "development") {
    return { mode: "outbox", mailer: createOutboxMailer() };
  }
  return { mode: "unconfigured", mailer: null };
}
