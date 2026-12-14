import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { images } from "@/db/schema";
import { DomainError } from "@/lib/errors";

const MAX_BYTES = 4 * 1024 * 1024;

type ImageExt = "jpg" | "png" | "gif" | "webp";

const CONTENT_TYPES: Record<ImageExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((byte, index) => bytes[index] === byte);
}

export function detectImage(bytes: Uint8Array): ImageExt | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "png";
  if (startsWith(bytes, [0x47, 0x49, 0x46])) return "gif";
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

export function uploadDir(): string {
  return path.join(process.cwd(), "data", "uploads");
}

function imageKey(url: string | null): { id: string; ext: ImageExt } | null {
  if (!url?.startsWith("/media/")) return null;
  const key = url.slice("/media/".length);
  const match = key.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png|gif|webp)$/i);
  if (!match?.[1] || !match[2]) return null;
  return { id: match[1].toLowerCase(), ext: match[2].toLowerCase() as ImageExt };
}

export async function saveImage(db: AppDatabase, file: File): Promise<string> {
  if (file.size <= 0) throw new DomainError("Choose an image.");
  if (file.size > MAX_BYTES) throw new DomainError("Use an image under 4 MB.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = detectImage(bytes);
  if (!ext) throw new DomainError("Use a JPEG, PNG, WEBP, or GIF.");

  const id = crypto.randomUUID();
  await db.insert(images).values({
    id,
    contentType: CONTENT_TYPES[ext],
    bytes,
  });
  return `/media/${id}.${ext}`;
}

export function imageFilePath(url: string | null): string | null {
  const parsed = imageKey(url);
  if (!parsed) return null;
  return path.join(uploadDir(), `${parsed.id}.${parsed.ext}`);
}

async function readDiskImage(url: string): Promise<{ bytes: Uint8Array; contentType: string; ext: ImageExt } | null> {
  const filePath = imageFilePath(url);
  const parsed = imageKey(url);
  if (!filePath || !parsed) return null;
  try {
    const bytes = new Uint8Array(await readFile(filePath));
    const ext = detectImage(bytes);
    if (!ext || ext !== parsed.ext) return null;
    return { bytes, contentType: CONTENT_TYPES[ext], ext };
  } catch {
    return null;
  }
}

export async function readStoredImage(
  db: AppDatabase,
  key: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const url = `/media/${key}`;
  const parsed = imageKey(url);
  if (!parsed) return null;

  const rows = await db
    .select({ bytes: images.bytes, contentType: images.contentType })
    .from(images)
    .where(eq(images.id, parsed.id))
    .limit(1);
  const row = rows[0];
  if (row) return { bytes: row.bytes, contentType: row.contentType };

  const disk = await readDiskImage(url);
  if (!disk) return null;

  await db
    .insert(images)
    .values({
      id: parsed.id,
      contentType: disk.contentType,
      bytes: disk.bytes,
    })
    .onConflictDoNothing();
  return { bytes: disk.bytes, contentType: disk.contentType };
}

export async function deleteImageFile(db: AppDatabase, url: string | null): Promise<void> {
  const parsed = imageKey(url);
  if (parsed) await db.delete(images).where(eq(images.id, parsed.id));

  const filePath = imageFilePath(url);
  if (!filePath) return;
  await rm(filePath, { force: true });
}

export function fileFromForm(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  if (!(value instanceof File) || value.size === 0) return null;
  return value;
}
