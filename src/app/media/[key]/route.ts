import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { readStoredImage } from "@/lib/uploads";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to see family photos.", { status: 401 });

  const { key } = await context.params;
  const image = await readStoredImage(await getDb(), key);
  if (!image) return new Response("Not found.", { status: 404 });

  return new Response(Buffer.from(image.bytes), {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, max-age=86400",
    },
  });
}
