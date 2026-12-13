import sharp from "sharp";
import { adminClient, failure, guard, json } from "@/lib/supabase";
import { bucket, fetchUploads } from "@/lib/uploads";
import { categories, poseTags, type PoseTag } from "@/lib/poses";

export async function GET() {
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  try {
    return json(await fetchUploads(client, true));
  } catch {
    return failure("Could not load uploads.", 503);
  }
}

export async function POST(request: Request) {
  const denied = guard(request, 4 * 1024 ** 2);
  if (denied) return denied;
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);

  const form = await request.formData().catch(() => null);
  if (!form) return failure("Invalid upload.");
  const photo = form.get("photo");
  const title = String(form.get("title") ?? "").trim();
  const tip = String(form.get("tip") ?? "").trim();
  const path = form.get("path");
  const tags = form.getAll("tags");
  if (!title || title.length > 80 || !tip || tip.length > 300 ||
      !categories.some(c => c.subcategories.some(s => path === c.name + "/" + s)) ||
      tags.length > poseTags.length || !tags.every(t => poseTags.includes(t as PoseTag)))
    return failure("Check the pose details.");
  if (!(photo instanceof File) || photo.type !== "image/webp") return failure("Expected WebP.");
  let bytes: Buffer;
  try {
    const image = sharp(await photo.arrayBuffer(), { limitInputPixels: 1440 ** 2 });
    const info = await image.metadata();
    if (info.format !== "webp" || info.width > 1440 || info.height > 1440 || (info.pages ?? 1) > 1)
      return failure("Invalid image dimensions or format.");
    bytes = await image.webp({ quality: 90 }).toBuffer();
  } catch {
    return failure("Cannot decode the image.");
  }

  const row = { id: crypto.randomUUID(), title, tip, path, tags,
    featured: form.has("featured"), published: true };
  const storage = client.storage.from(bucket);
  const key = row.id + ".webp";
  const upload = await storage.upload(key, bytes, { contentType: "image/webp" });
  if (upload.error) return failure("Image upload failed.", 502);
  const { error } = await client.from("pose_uploads").insert(row);
  if (error) {
    if (error.code) await storage.remove([key]);
    return failure("Pose could not be published.", 502);
  }
  return json(row, 201);
}
