"use client";

import { useSyncExternalStore } from "react";
import { poses } from "@/lib/poses";
import type { CameraPose } from "@/lib/pose-guide";

const STORAGE_KEY = "picshow-favorites";
const NOTHING_SAVED: CameraPose[] = [];
const libraryPoses = new Map(poses.map((pose) => [pose.id, pose]));
const listeners = new Set<() => void>();
let cached: CameraPose[] | null = null;

function isWebPose(value: unknown): value is CameraPose {
  const pose = value as CameraPose | null;
  return (
    typeof pose === "object" &&
    pose !== null &&
    [pose.id, pose.title, pose.tip].every((field) => typeof field === "string") &&
    [pose.image, pose.thumb].every(
      (url) => typeof url === "string" && url.startsWith("https://"),
    )
  );
}

/** Library poses are stored as ids; web poses keep the details needed to reopen them. */
function readFavorites(): CameraPose[] {
  if (typeof window === "undefined") return NOTHING_SAVED;
  if (cached) return cached;

  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem("posely-favorites") ?? "[]",
    );
    cached = Array.isArray(stored)
      ? stored.flatMap((entry: unknown) => {
          if (typeof entry === "string") return libraryPoses.get(entry) ?? [];
          if (entry && typeof entry === "object" && "id" in entry &&
              typeof entry.id === "string" && /^(upload|library)-[a-f0-9-]{36}$/.test(entry.id)) {
            const image = entry.id.startsWith("library-") ? "" : "/api/images/" + entry.id.slice(7);
            return { ...(entry as CameraPose), image, thumb: image };
          }
          return isWebPose(entry) ? entry : [];
        })
      : NOTHING_SAVED;
  } catch (error) {
    console.error("Could not load saved Picshow poses:", error);
    cached = NOTHING_SAVED;
  }
  return cached;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", handleStorageChange);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("storage", handleStorageChange);
    }
  };
}

function handleStorageChange(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  cached = null;
  listeners.forEach((listener) => listener());
}

export function useFavorites() {
  return useSyncExternalStore(subscribe, readFavorites, () => NOTHING_SAVED);
}

export function saveFavorites(favorites: CameraPose[]) {
  const entries = favorites.map((pose) => {
    if (libraryPoses.has(pose.id)) return pose.id;
    const { id, title, tip, image, thumb, credit } = pose;
    return { id, title, tip, image, thumb, credit };
  });
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  cached = favorites;
  listeners.forEach((listener) => listener());
}
