import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/passwords";

describe("passwords", () => {
  it("round-trips a password and rejects a different one", async () => {
    const stored = await hashPassword("hearth-demo");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("hearth-demo", stored)).toBe(true);
    expect(await verifyPassword("wrong-password", stored)).toBe(false);
    expect(await verifyPassword("hearth-demo", "not-a-hash")).toBe(false);
  });
});
