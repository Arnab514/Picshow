import type { CameraPose } from "@/lib/pose-guide";

export type WebPhoto = {
  id: string;
  title: string;
  image: string;
  thumb: string;
  credit: { label: string; url: string };
};

export type WebSearchResponse = { photos: WebPhoto[]; hasMore: boolean };

export const GENERIC_TIP =
  "Match the outline: feet and hips first, then shoulders, then hands.";

export function webPhotoToPose(photo: WebPhoto): CameraPose {
  return {
    id: photo.id,
    title: photo.title,
    tip: GENERIC_TIP,
    image: photo.image,
    thumb: photo.thumb,
    credit: photo.credit,
  };
}

export async function searchWeb(query: string, page: number, signal: AbortSignal) {
  const params = new URLSearchParams({ q: query, page: String(page) });
  const response = await fetch(`/api/search?${params}`, { signal });
  const body = (await response.json()) as WebSearchResponse & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Web search failed.");
  return body;
}

export function googleImagesUrl(query: string) {
  return `https://www.google.com/search?${new URLSearchParams({
    tbm: "isch",
    q: `${query} pose photo ideas`,
  })}`;
}
