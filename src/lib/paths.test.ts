import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/paths";

describe("safeNext", () => {
  it("keeps in-app paths and drops external targets", () => {
    expect(safeNext("/recipes/abc")).toBe("/recipes/abc");
    expect(safeNext("/settings?tab=photo")).toBe("/settings?tab=photo");
    expect(safeNext(null)).toBe("/recipes");
    expect(safeNext("https://example.com")).toBe("/recipes");
    expect(safeNext("//example.com")).toBe("/recipes");
    expect(safeNext("/\\evil")).toBe("/recipes");
  });
});
