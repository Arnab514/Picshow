import { adminClient, failure, guard, json } from "@/lib/supabase";
import { bucket } from "@/lib/uploads";
import { pathOptions, type Edit } from "@/lib/builtins";
import { poses, poseTags } from "@/lib/poses";
import { validatePhoto } from "@/lib/validate-photo";

const setup = "Check admin access and run supabase/builtins.sql in Supabase.";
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

export async function POST(request: Request) {
  const denied = guard(request, 4 * 1024 ** 2);
  if (denied) return denied;
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  const form = await request.formData().catch(() => null);
  const source = poses.find(p => p.id === form?.get("id"));
  if (!form || !source) return failure("Unknown built-in pose.");
  const id = source.id;
  const table = client.from("builtin_edits");
  const found = await table.select("*").eq("id", id).maybeSingle();
  if (found.error) return failure(setup, 503);
  const old: Edit | null = found.data;
  if ((old?.version ?? "") !== form.get("version")) return failure(conflict, 409);
  const storage = client.storage.from(bucket);
  const remove = async (key: string) => {
    const { error } = await storage.remove([key + ".webp"]);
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
  const paths = strings(form, "paths", pathOptions);
  const tags = strings(form, "tags", poseTags);
  if (!title || title.length > 100 || !tip || tip.length > 400 || description.length > 500 ||
      !paths?.length || !tags || (state !== "live" && state !== "hidden" && state !== "trash"))
    return failure("Enter a title, a camera tip and at least one collection.");

  const photo = form.get("photo");
  let photo_id = form.has("originalPhoto") ? null : old?.photo_id ?? null;
  if (photo) {
    const bytes = await validatePhoto(photo);
    if (bytes instanceof Response) return bytes;
    photo_id = crypto.randomUUID();
    const upload = await storage.upload(photo_id + ".webp", bytes, { contentType: "image/webp" });
    if (upload.error) return failure("Check the pose-library bucket and admin upload policy. Sign in again if your role changed.", 502);
  }
  const edit: Edit = {
    id, title, tip, description, paths, tags, state, photo_id,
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
