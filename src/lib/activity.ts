export const events = ["try_click", "pose_open", "favorite", "unfavorite", "capture", "download", "share"] as const;
type EventName = (typeof events)[number];

export function track(event: EventName, id: string) {
  // Never include a reference image, search, filename or camera data.
  const poseId = id.startsWith("own-") ? "personal" : id;
  void fetch("/api/activity", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", "x-picshow": "1" },
    body: JSON.stringify({ event, poseId }),
  }).then(response => {
    if (!response.ok) console.warn("Activity could not be recorded", response.status);
  }).catch(() => { /* Offline activity should never block the camera. */ });
}
