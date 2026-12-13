import type { NextRequest } from "next/server";
import type { WebPhoto, WebSearchResponse } from "@/lib/web-search";

const PAGE_SIZE = 20;
const TIMEOUT_MS = 8000;

const PEOPLE_WORDS =
  /\b(people|person|man|men|woman|women|girl|girls|boy|boys|couple|couples|friends|family|bride|groom|portrait|rider|model|selfie)\b/i;

type PexelsPhoto = {
  id: number;
  url: string;
  alt: string | null;
  photographer: string;
  src: { large: string; medium: string };
};

type OpenversePhoto = {
  id: string;
  title: string | null;
  url: string;
  thumbnail: string | null;
  tags: { name: string }[] | null;
  creator: string | null;
  license: string;
  license_version: string | null;
  foreign_landing_url: string;
};

async function getJson<T>(url: URL, headers?: HeadersInit): Promise<T> {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url.hostname} replied ${response.status}`);
  return response.json() as Promise<T>;
}

async function searchPexels(query: string, page: number, key: string) {
  const url = new URL("https://api.pexels.com/v1/search");
  const person = PEOPLE_WORDS.test(query) ? "" : " person";
  const india = /\bindian?\b/i.test(query) ? "" : " india";
  url.searchParams.set("query", `${query}${person}${india}`);
  url.searchParams.set("per_page", String(PAGE_SIZE));
  url.searchParams.set("page", String(page));

  const data = await getJson<{ photos: PexelsPhoto[]; next_page?: string }>(url, {
    Authorization: key,
  });
  return {
    hasMore: Boolean(data.next_page),
    photos: data.photos.map(
      (photo): WebPhoto => ({
        id: `pexels-${photo.id}`,
        title: photo.alt?.trim() || "Pose idea",
        image: photo.src.large,
        thumb: photo.src.medium,
        credit: { label: `${photo.photographer} / Pexels`, url: photo.url },
      }),
    ),
  };
}

/** Historic scans, animals, objects and photos of children make poor pose references. */
const UNSUITABLE =
  /\b(child|children|kid|kids|baby|babies|toddler|infant|boy|boys|calendar|poster|painting|statue|map|archive|puppy|puppies|dog|dogs|cat|cats|kitten|cow|cows|bird|birds|monkey|insect|butterfly)\b/i;

/** Uploaders often leave the camera's file name as the title. */
function cleanTitle(title: string | null, query: string) {
  const text = (title ?? "").replace(/\.(jpe?g|png|webp)$/i, "").replace(/[_\s]+/g, " ").trim();
  const looksLikeFile = /^\S*\d{2,}\S*$/.test(text) || /^(img|dsc|dscn|dscf|pxl)\b/i.test(text);
  return text && !looksLikeFile
    ? text
    : `${query.charAt(0).toUpperCase()}${query.slice(1)} idea`;
}

async function fetchOpenverse(query: string, page: number) {
  const url = new URL("https://api.openverse.org/v1/images/");
  url.searchParams.set("q", query);
  url.searchParams.set("page_size", String(PAGE_SIZE));
  url.searchParams.set("page", String(page));
  // The guide is a modified copy, so only ask for licences that allow that.
  url.searchParams.set("license_type", "commercial,modification");
  return getJson<{ page_count: number; results: OpenversePhoto[] }>(url);
}

async function searchOpenverse(query: string, page: number) {
  const queries = PEOPLE_WORDS.test(query)
    ? [query]
    : [`${query} +(woman | man | girl | couple | portrait)`, `${query} portrait`];
  const settled = await Promise.allSettled(
    queries.map((text) => fetchOpenverse(text, page)),
  );
  const pages = settled.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );
  if (!pages.length) throw (settled[0] as PromiseRejectedResult).reason;

  const unique = new Map<string, OpenversePhoto>();
  for (const photo of pages.flatMap(({ results }) => results)) {
    const words = [photo.title, ...(photo.tags ?? []).map(({ name }) => name)];
    if (photo.url.startsWith("https://") && !UNSUITABLE.test(words.join(" "))) {
      unique.set(photo.id, photo);
    }
  }
  return {
    hasMore: pages.some((result) => page < result.page_count),
    photos: [...unique.values()].map(
      (photo): WebPhoto => ({
        id: `openverse-${photo.id}`,
        title: cleanTitle(photo.title, query),
        image: photo.url,
        thumb: photo.thumbnail ?? photo.url,
        credit: {
          label: `${photo.creator ?? "Unknown"} / CC ${photo.license.toUpperCase()} ${photo.license_version ?? ""}`.trim(),
          url: photo.foreign_landing_url,
        },
      }),
    ),
  };
}

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "")
    .replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  const requestedPage = Number(request.nextUrl.searchParams.get("page") ?? 1);
  const page = Number.isInteger(requestedPage)
    ? Math.min(Math.max(requestedPage, 1), 10)
    : 1;

  if (query.length < 2) {
    return Response.json({ error: "Type at least two letters." }, { status: 400 });
  }

  const pexelsKey = process.env.PEXELS_API_KEY;
  try {
    let found: Awaited<ReturnType<typeof searchPexels>> | null = null;
    if (pexelsKey) {
      found = await searchPexels(query, page, pexelsKey).catch((error: unknown) => {
        console.error("Pexels search failed, using Openverse:", error);
        return null;
      });
    }
    if (!found || (page === 1 && found.photos.length === 0)) {
      found = await searchOpenverse(query, page);
    }
    const body: WebSearchResponse = { photos: found.photos, hasMore: found.hasMore };
    return Response.json(body, {
      headers: {
        "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("Web pose search failed:", error);
    return Response.json(
      { error: "Web search isn’t responding right now. Your library still works." },
      { status: 502 },
    );
  }
}
