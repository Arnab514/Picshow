import { readDirectory } from "@/lib/directory-server";
import { labels, audiences, type Audience } from "@/lib/categories";
import { adminClient, failure, guard, json } from "@/lib/supabase";
import { fields, validId } from "@/lib/uploads";

export async function PATCH(request: Request, { params }: RouteContext<"/api/admin/poses/[id]">) {
  const denied = guard(request);
  if (denied) return denied;
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!validId.test(id) || !body || !Object.keys(body).length ||
      !Object.entries(body).every(([k, v]) => k === "description"
        ? typeof v === "string" && v.length <= 500
        : k === "audience" ? audiences.includes(v as Audience)
        : k === "path" ? typeof v === "string"
        : ["published", "featured"].includes(k) && typeof v === "boolean"))
    return failure("Invalid change.");
  if ("path" in body) {
    const directory = await readDirectory(client);
    if (!directory || !labels(directory.groups).has(body.path)) return failure("Select an existing category.");
  }
  const { data, error } = await client.from("pose_uploads").update(body).eq("id", id).select(fields).single();
  if (error) return failure("Could not update pose.", 502);
  return json(data);
}
