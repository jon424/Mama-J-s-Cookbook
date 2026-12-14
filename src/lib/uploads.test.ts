import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import { createTestDatabase } from "@/db/test-db";
import { deleteImageFile, detectImage, readStoredImage, saveImage, uploadDir } from "@/lib/uploads";

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0x00, 0x01, 0x02]);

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

describe("stored images", () => {
  let db: AppDatabase;
  let close: () => Promise<void>;

  beforeAll(async () => {
    const created = await createTestDatabase();
    db = created.db;
    close = created.close;
  });

  afterAll(async () => {
    await close();
  });

  it("keeps an uploaded picture in the database after the file is gone", async () => {
    const file = new File([jpeg], "portrait.jpg", { type: "image/jpeg" });
    const url = await saveImage(db, file);
    const key = url.slice("/media/".length);

    const stored = await readStoredImage(db, key);
    expect(stored?.contentType).toBe("image/jpeg");
    expect(stored?.bytes).toEqual(jpeg);

    await deleteImageFile(db, url);
    expect(await readStoredImage(db, key)).toBeNull();
  });

  it("copies an older disk photo into the database the first time it is read", async () => {
    const id = crypto.randomUUID();
    const filename = `${id}.jpg`;
    const filePath = path.join(uploadDir(), filename);
    await mkdir(uploadDir(), { recursive: true });
    await writeFile(filePath, jpeg);

    try {
      const stored = await readStoredImage(db, filename);
      expect(stored?.bytes).toEqual(jpeg);
      await rm(filePath, { force: true });
      const again = await readStoredImage(db, filename);
      expect(again?.bytes).toEqual(jpeg);
    } finally {
      await rm(filePath, { force: true });
      await deleteImageFile(db, `/media/${filename}`);
    }
  });
});
