import { readFile } from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";
import { imageFilePath } from "@/lib/uploads";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to see family photos.", { status: 401 });

  const { key } = await context.params;
  const filePath = imageFilePath(`/media/${key}`);
  if (!filePath) return new Response("Not found.", { status: 404 });

  try {
    const bytes = await readFile(filePath);
    const extension = key.split(".").pop() ?? "";
    return new Response(bytes, {
      headers: {
        "Content-Type": TYPES[extension] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return new Response("Not found.", { status: 404 });
  }
}
