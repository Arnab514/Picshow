"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "posely-favorites";
const EMPTY_FAVORITES: string[] = [];
const listeners = new Set<() => void>();
let cachedFavorites: string[] | null = null;

function readFavorites(): string[] {
  if (typeof window === "undefined") return EMPTY_FAVORITES;
  if (cachedFavorites) return cachedFavorites;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    cachedFavorites =
      Array.isArray(parsed) &&
      parsed.every((favorite): favorite is string => typeof favorite === "string")
        ? parsed
        : EMPTY_FAVORITES;
  } catch (error) {
    console.error("Could not load saved Posely poses:", error);
    cachedFavorites = EMPTY_FAVORITES;
  }

  return cachedFavorites;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", handleStorageChange);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorageChange);
  };
}

function handleStorageChange(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  cachedFavorites = null;
  listeners.forEach((listener) => listener());
}

export function useFavorites() {
  return useSyncExternalStore(subscribe, readFavorites, () => EMPTY_FAVORITES);
}

export function saveFavorites(favorites: string[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
  cachedFavorites = favorites;
  listeners.forEach((listener) => listener());
}
