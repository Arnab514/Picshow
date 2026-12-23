import { adminClient, failure, guard, json } from "@/lib/supabase";
import { bucket, validId } from "@/lib/uploads";
import { poses } from "@/lib/poses";
import { poseThumbnailWidths } from "@/lib/pose-images";

export async function DELETE(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  const body = await request.json().catch(() => null);
  if (body?.confirm !== "delete") return failure("Confirm permanent deletion.");
  if (!body.retry) {
    const { id, version } = body;
    if (typeof id !== "string") return failure("Missing pose ID.");
    const kind = validId.test(id) ? "upload" :
      id.startsWith("library-") && validId.test(id.slice(8)) ? "guided" :
      poses.some(p => p.id === id) ? "original" : null;
    if (!kind || (kind !== "upload" && typeof version !== "string")) return failure("Invalid pose.");
    const { data, error } = await client.rpc("delete_library_pose", {
      kind, pose_id: id, expected_version: version ?? "",
    });
    if (error) return failure("Could not delete. Check admin rights and library-management.sql.", 503);
    if (!data) return failure("Pose missing or changed. Reload before deleting.", 409);
  }

  // The database records pending work so a Storage outage can be retried safely.
  const pending = await client.from("pose_cleanup").select("photo_id").limit(100);
  if (pending.error) return json({ pending: true });
  const ids = pending.data.map(row => row.photo_id as string);
  if (!ids.length) return json({ pending: false });
  const suffixes = ["", "-cutout", "-outline", ...poseThumbnailWidths.map(width => `-thumb-${width}`)];
  const files = ids.flatMap(id => suffixes.map(suffix => id + suffix + ".webp"));
  const removed = await client.storage.from(bucket).remove(files);
  if (removed.error) return json({ pending: true });
  const done = await client.from("pose_cleanup").delete().in("photo_id", ids);
  return json({ pending: Boolean(done.error) || ids.length === 100 });
}
