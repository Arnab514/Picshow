import { adminClient, failure, guard, json } from "@/lib/supabase";
import { bucket, validId } from "@/lib/uploads";
import { readDirectory } from "@/lib/directory-server";
import { labels, audiences, type Audience } from "@/lib/categories";
import { type Edit, type Geometry } from "@/lib/builtins";
import { poses, poseTags } from "@/lib/poses";
import { createPoseThumbnails, validatePhoto } from "@/lib/validate-photo";
import { poseThumbnailWidths } from "@/lib/pose-images";

const setup = "Check admin access and run supabase/builtins.sql and supabase/guided-poses.sql in Supabase.";
const conflict = "This pose changed elsewhere. Reload before editing it again.";

export async function GET() {
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  const { data, error } = await client.from("builtin_edits").select("*");
  return error ? failure(setup, 503) : json(data);
}

function strings<T extends string>(form: FormData, field: string, options: T[]) {
  const values = [...new Set(form.getAll(field))];
  if (!values.every(value => options.includes(value as T))) return null;
  return values as T[];
}

function geometry(value: FormDataEntryValue | null): Geometry | null {
  if (typeof value !== "string") return null;
  try {
    const { ratio, box: { x, y, w, h } } = JSON.parse(value);
    if (![ratio, x, y, w, h].every(Number.isFinite) || ratio <= 0 || ratio > 1440 ||
        x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1.00001 || y + h > 1.00001)
      return null;
    return { ratio, box: { x, y, w, h } };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const denied = guard(request, 4 * 1024 ** 2);
  if (denied) return denied;
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  const form = await request.formData().catch(() => null);
  if (!form) return failure("Invalid form.");
  const creating = form.get("id") === "new";
  const id = creating ? "library-" + crypto.randomUUID() : String(form.get("id"));
  const custom = id.startsWith("library-") && validId.test(id.slice(8));
  if (!custom && !poses.some(p => p.id === id)) return failure("Unknown built-in pose.");
  if (custom && (form.has("reset") || form.has("originalPhoto")))
    return failure("This pose has no bundled original.");
  const table = client.from("builtin_edits");
  const found = creating ? { data: null, error: null } : await table.select("*").eq("id", id).maybeSingle();
  if (found.error) return failure(setup, 503);
  const old: Edit | null = found.data;
  if (old?.state === "deleted") return failure("Permanently deleted.", 410);
  if (!creating && custom && !old) return failure("Pose not found.", 404);
  if ((old?.version ?? "") !== form.get("version")) return failure(conflict, 409);
  const storage = client.storage.from(bucket);
  const remove = async (key: string) => {
    const suffixes = ["", "-cutout", "-outline", ...poseThumbnailWidths.map(width => `-thumb-${width}`)];
    const { error } = await storage.remove(suffixes.map(suffix => key + suffix + ".webp"));
    return error ? "Saved, but the previous file needs manual cleanup in Storage." : "";
  };

  if (form.has("reset")) {
    if (!old) return failure("Already original.");
    const reset = await table.delete().eq("id", id).eq("version", old.version).select("id");
    if (reset.error || !reset.data.length) return failure(conflict, 409);
    return json({ edit: null, warning: old.photo_id ? await remove(old.photo_id) : "" });
  }

  const title = String(form.get("title") ?? "").trim();
  const tip = String(form.get("tip") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const state = form.get("state");
  const directory = await readDirectory(client);
  if (!directory) return failure("Check library-management.sql.", 503);
  const paths = strings(form, "paths", [...labels(directory.groups).keys()]);
  const audience = (form.get("audience") ?? "Auto") as Audience;
  if (!audiences.includes(audience)) return failure("Invalid audience.");
  const tags = strings(form, "tags", poseTags);
  if (!title || title.length > 100 || !tip || tip.length > 400 || description.length > 500 ||
      !paths?.length || !tags || (state !== "live" && state !== "hidden" && state !== "trash"))
    return failure("Enter a title, a camera tip and at least one collection.");

  const photo = form.get("photo");
  let photo_id = form.has("originalPhoto") ? null : old?.photo_id ?? null;
  let guide = photo_id ? old?.guide ?? null : null;
  if (creating && (!photo || state === "trash")) return failure("Choose a photo and visibility.");
  if (photo) {
    const bytes = await validatePhoto(photo);
    if (bytes instanceof Response) return bytes;
    const files = [{ suffix: "", bytes }, ...(await createPoseThumbnails(bytes))];
    guide = geometry(form.get("guide"));
    if (custom || form.has("guide")) {
      if (!guide) return failure("A valid camera guide is required.");
      for (const part of ["cutout", "outline"]) {
        const asset = await validatePhoto(form.get(part));
        if (asset instanceof Response) return asset;
        files.push({ suffix: "-" + part, bytes: asset });
      }
    }
    photo_id = crypto.randomUUID();
    const uploaded: string[] = [];
    for (const file of files) {
      const key = photo_id + file.suffix + ".webp";
      const upload = await storage.upload(key, file.bytes, { contentType: "image/webp" });
      if (upload.error) {
        if (uploaded.length) await storage.remove(uploaded);
        return failure("Check the pose-library bucket and admin upload policy. Sign in again if your role changed.", 502);
      }
      uploaded.push(key);
    }
  }
  const edit: Edit = {
    id, title, tip, description, paths, tags, state, photo_id, guide, audience,
    featured: form.has("featured"), version: crypto.randomUUID(),
  };
  const result = old
    ? await table.update(edit).eq("id", id).eq("version", old.version).select("id")
    : await table.insert(edit).select("id");
  if (result.error || !result.data.length) {
    if (photo && photo_id && (!result.error || result.error.code)) await remove(photo_id);
    return result.error && result.error.code !== "23505" ? failure(setup, 503) : failure(conflict, 409);
  }
  const warning = old?.photo_id && old.photo_id !== photo_id ? await remove(old.photo_id) : "";
  return json({ edit, warning });
}
