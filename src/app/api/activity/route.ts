import { events } from "@/lib/activity";
import { backend, failure, guard, identity, json } from "@/lib/supabase";

export async function POST(request: Request) {
  const blocked = guard(request, 512, "activity");
  if (blocked) return blocked;
  const body = await request.json().catch(() => null);
  if (!events.includes(body?.event) || typeof body.poseId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(body.poseId)) return failure("Invalid activity.");

  const current = await identity();
  if (!current && !["try_click", "favorite", "unfavorite"].includes(body.event)) {
    return failure("Sign in to use the camera.", 401);
  }
  const { error } = await backend(current?.access).from("pose_activity").insert({
    event: body.event, pose_id: body.poseId, user_id: current?.user.id ?? null,
  });
  if (error) return failure("Could not record activity.", 502);
  return json({ ok: true }, 201);
}
