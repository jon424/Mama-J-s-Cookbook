import { describe, expect, it } from "vitest";
import { detectImage } from "@/lib/uploads";

describe("detectImage", () => {
  it("recognizes common image signatures and rejects other bytes", () => {
    expect(detectImage(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toBe("jpg");
    expect(detectImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe("png");
    expect(detectImage(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe("gif");
    const webp = new Uint8Array(12);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    expect(detectImage(webp)).toBe("webp");
    expect(detectImage(Uint8Array.from([0x00, 0x01, 0x02]))).toBeNull();
  });
});
