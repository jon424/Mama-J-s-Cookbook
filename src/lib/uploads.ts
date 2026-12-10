import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DomainError } from "@/lib/errors";

const MAX_BYTES = 4 * 1024 * 1024;

type ImageExt = "jpg" | "png" | "gif" | "webp";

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

export async function saveImage(file: File): Promise<string> {
  if (file.size <= 0) throw new DomainError("Choose an image.");
  if (file.size > MAX_BYTES) throw new DomainError("Use an image under 4 MB.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = detectImage(bytes);
  if (!ext) throw new DomainError("Use a JPEG, PNG, WEBP, or GIF.");

  const filename = `${crypto.randomUUID()}.${ext}`;
  const directory = uploadDir();
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), bytes);
  return `/media/${filename}`;
}

export function imageFilePath(url: string | null): string | null {
  if (!url?.startsWith("/media/")) return null;
  const key = url.slice("/media/".length);
  if (!/^[\w.-]+$/.test(key)) return null;
  return path.join(uploadDir(), key);
}

export async function deleteImageFile(url: string | null): Promise<void> {
  const filePath = imageFilePath(url);
  if (!filePath) return;
  await rm(filePath, { force: true });
}

export function fileFromForm(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  if (!(value instanceof File) || value.size === 0) return null;
  return value;
}
