import sharp from "sharp";
import { adminClient, backend, configured, failure } from "@/lib/supabase";
import { bucket, validId } from "@/lib/uploads";
import { poseThumbnailKey, poseThumbnailWidths } from "@/lib/pose-images";

export async function GET(request: Request, { params }: RouteContext<"/api/images/[id]">) {
  const { id } = await params;
  if (!validId.test(id.replace(/-(cutout|outline)$/, "")) || !configured()) return failure("Image unavailable.", 404);
  const search = new URL(request.url).searchParams;
  const preview = search.get("thumb") === "1";
  const requestedWidth = Number(search.get("w"));
  const width = poseThumbnailWidths.includes(requestedWidth as typeof poseThumbnailWidths[number])
    ? requestedWidth : 360;
  const key = id + ".webp";
  const thumbnailKey = poseThumbnailKey(id, width);
  const storage = backend().storage.from(bucket);
  let result = await storage.download(preview ? thumbnailKey : key);
  let storedThumbnail = preview && !result.error;
  let published = !result.error;
  if (result.error && preview) {
    result = await storage.download(key);
    published = !result.error;
  }
  if (result.error) {
    const admin = await adminClient();
    if (admin) {
      const adminStorage = admin.storage.from(bucket);
      if (preview) {
        result = await adminStorage.download(thumbnailKey);
        storedThumbnail = !result.error;
      }
      if (result.error) result = await adminStorage.download(key);
    }
  }
  if (!result.data) return failure("Image unavailable.", 404);
  const body = preview && !storedThumbnail
    ? new Uint8Array(await sharp(await result.data.arrayBuffer())
        .resize({ width, height: Math.round(width * 1.21), fit: "cover", withoutEnlargement: true })
        .webp({ quality: 42, effort: 4 }).toBuffer())
    : result.data;
  return new Response(body, { headers: {
    "Content-Type": "image/webp",
    "Cache-Control": preview && published ? "public, max-age=86400, immutable" : "private, no-store",
    "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin",
  } });
}
