import type { CameraPose } from "./pose-guide";
import type { PoseTag } from "./poses";

export type WebResults = {
  query: string;
  page: number;
  poses: CameraPose[];
  hasMore: boolean;
  error: string;
};

export type ReturnPoint = {
  id: string;
  view: string;
  search: string;
  subcategory: string | null;
  tag: PoseTag | null;
  audience: string;
  limit: number;
  web: WebResults | null;
  top: number;
  expires: number;
};

// Email confirmation can return in another tab. Keep only the selected ID
// and library state, never a personal reference file or camera frame.
const returnKey = "picshow-return";
let memoryReturn: ReturnPoint | null = null;
export function clearReturnPoint() {
  memoryReturn = null;
  try { localStorage.removeItem(returnKey); } catch { /* Storage disabled. */ }
}

export function takeReturnPoint(): ReturnPoint | null {
  let point = memoryReturn;
  try {
    const raw = localStorage.getItem(returnKey);
    if (raw) point = JSON.parse(raw);
  } catch { /* Use the in-memory copy when storage is disabled. */ }
  clearReturnPoint();
  if (!point || !(point.expires > Date.now()) || typeof point.search !== "string" ||
      typeof point.view !== "string" || typeof point.id !== "string" ||
      (point.web && (!Array.isArray(point.web.poses) || !point.web.poses.every(p =>
        typeof p?.id === "string" && typeof p.image === "string" && p.image.startsWith("https://") &&
        typeof p.thumb === "string" && p.thumb.startsWith("https://"))))) return null;
  return point;
}

export function rememberPoint(state: Omit<ReturnPoint, "expires">) {
  const point = { ...state, expires: Date.now() + 30 * 60_000 };
  try {
    localStorage.setItem(returnKey, JSON.stringify(point));
    memoryReturn = null;
  } catch { memoryReturn = point; }
}
