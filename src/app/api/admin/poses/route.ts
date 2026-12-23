import { createPoseThumbnails, validatePhoto } from "@/lib/validate-photo";
import { adminClient, failure, guard, json } from "@/lib/supabase";
import { bucket, fetchUploads } from "@/lib/uploads";
import { readDirectory } from "@/lib/directory-server";
import { labels, audiences, type Audience } from "@/lib/categories";
import { poseTags, type PoseTag } from "@/lib/poses";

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
  const description = String(form.get("description") ?? "").trim();
  const path = form.get("path");
  const tags = form.getAll("tags");
  const directory = await readDirectory(client);
  if (!directory) return failure("Check library-management.sql.", 503);
  const audience = (form.get("audience") ?? "Auto") as Audience;
  if (description.length > 500 || !title || title.length > 80 || !tip || tip.length > 300 ||
      typeof path !== "string" || !labels(directory.groups).has(path) || !audiences.includes(audience) ||
      tags.length > poseTags.length || !tags.every(t => poseTags.includes(t as PoseTag)))
    return failure("Check the pose details.");
  const bytes = await validatePhoto(photo);
  if (bytes instanceof Response) return bytes;
  const row = { id: crypto.randomUUID(), title, tip, description, path, audience, tags,
    featured: form.has("featured"), published: true };
  const storage = client.storage.from(bucket);
  const key = row.id + ".webp";
  const files = [{ key, bytes }, ...(await createPoseThumbnails(bytes)).map(file => ({
    key: row.id + file.suffix + ".webp",
    bytes: file.bytes,
  }))];
  const uploaded: string[] = [];
  for (const file of files) {
    const upload = await storage.upload(file.key, file.bytes, { contentType: "image/webp" });
    if (upload.error) {
      if (uploaded.length) await storage.remove(uploaded);
      return failure("Image upload failed.", 502);
    }
    uploaded.push(file.key);
  }
  const { error } = await client.from("pose_uploads").insert(row);
  if (error) {
    if (error.code) await storage.remove(uploaded);
    return failure("Pose could not be published.", 502);
  }
  return json(row, 201);
}
