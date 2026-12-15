import sharp from "sharp";
import { adminClient, backend, configured, failure } from "@/lib/supabase";
import { bucket, validId } from "@/lib/uploads";

export async function GET(request: Request, { params }: RouteContext<"/api/images/[id]">) {
  const { id } = await params;
  if (!validId.test(id.replace(/-(cutout|outline)$/, "")) || !configured()) return failure("Image unavailable.", 404);
  const key = id + ".webp";
  // Storage policies allow anonymous reads only for published poses.
  let result = await backend().storage.from(bucket).download(key);
  const published = !result.error;
  if (result.error) {
    const admin = await adminClient();
    if (admin) result = await admin.storage.from(bucket).download(key);
  }
  if (!result.data) return failure("Image unavailable.", 404);
  const preview = new URL(request.url).searchParams.get("thumb") === "1";
  const body = preview
    ? new Uint8Array(await sharp(await result.data.arrayBuffer())
        .resize({ width: 336, height: 406, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 62 }).toBuffer())
    : result.data;
  return new Response(body, { headers: {
    "Content-Type": "image/webp", "Cache-Control": preview && published ? "private, max-age=300" : "private, no-store",
    "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin",
  } });
}
