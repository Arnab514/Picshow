"use client";
/* eslint-disable @next/next/no-img-element -- photos come from many remote hosts */

import "./pose-library.css";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Camera,
  Heart,
  ImagePlus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { saveFavorites, useFavorites } from "@/lib/favorites";
import type { CameraPose } from "@/lib/pose-guide";
import {
  categories,
  matchesSearch,
  poses,
  poseTags,
  type PoseCategory,
  type PoseTag,
} from "@/lib/poses";
import {
  GENERIC_TIP,
  googleImagesUrl,
  searchWeb,
  webPhotoToPose,
} from "@/lib/web-search";

export type LibraryView = "All" | "Saved" | PoseCategory;

const QUICK_SEARCHES = [
  "Kashmir",
  "Goa beach",
  "Bike",
  "Car",
  "Couple",
  "Candid",
  "Saree",
  "Kurta",
  "Friends",
  "Cafe",
];
const PAGE_SIZE = 24;
const SEARCH_DELAY_MS = 700;

type WebResults = {
  query: string;
  page: number;
  poses: CameraPose[];
  hasMore: boolean;
  error: string;
};

type PoseLibraryProps = {
  view: LibraryView;
  onViewChange: (view: LibraryView) => void;
  onOpen: (pose: CameraPose, morePoses: CameraPose[]) => void;
  onMessage: (message: string) => void;
};

export function PoseLibrary({
  view,
  onViewChange,
  onOpen,
  onMessage,
}: PoseLibraryProps) {
  const favorites = useFavorites();
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [subcategory, setSubcategory] = useState<string | null>(null);
  const [tag, setTag] = useState<PoseTag | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [web, setWeb] = useState<WebResults | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const query = search.trim();
  const searching = query.length > 0;
  const searchesWeb = query.length >= 3;
  const webResults = web?.query === query ? web : null;

  const shown = useMemo<CameraPose[]>(() => {
    if (searching) return poses.filter((pose) => matchesSearch(pose, query));
    if (view === "Saved") return favorites;
    return poses.filter(
      (pose) =>
        (view === "All" ||
          pose.paths.some(
            (path) =>
              path.category === view &&
              (!subcategory || path.subcategory === subcategory),
          )) &&
        (!tag || pose.tags.includes(tag)),
    );
  }, [favorites, query, searching, subcategory, tag, view]);

  useEffect(() => {
    if (!searchesWeb) return;
    const controller = new AbortController();
    // Wait for a pause in typing so half-written words aren't searched.
    const timeout = setTimeout(async () => {
      try {
        const found = await searchWeb(query, 1, controller.signal);
        setWeb({
          query,
          page: 1,
          poses: found.photos.map(webPhotoToPose),
          hasMore: found.hasMore,
          error: "",
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn("Web pose search failed:", error);
        setWeb({
          query,
          page: 1,
          poses: [],
          hasMore: false,
          error:
            error instanceof TypeError
              ? "You’re offline. Your library still works."
              : "Web search isn’t responding right now. Your library still works.",
        });
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, searchesWeb]);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea, [role=dialog]")) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  async function loadMoreFromWeb() {
    if (!webResults) return;
    setLoadingMore(true);
    try {
      const page = webResults.page + 1;
      const found = await searchWeb(query, page, AbortSignal.timeout(15000));
      setWeb((current) => {
        if (current?.query !== query) return current;
        const known = new Set(current.poses.map((pose) => pose.id));
        return {
          ...current,
          page,
          hasMore: found.hasMore,
          poses: [
            ...current.poses,
            ...found.photos.filter(({ id }) => !known.has(id)).map(webPhotoToPose),
          ],
        };
      });
    } catch (error) {
      console.warn("Could not load more web poses:", error);
      onMessage("Couldn’t load more photos. Try again in a moment.");
    }
    setLoadingMore(false);
  }

  function changeSearch(value: string) {
    setSearch(value);
    setLimit(PAGE_SIZE);
  }

  function changeView(next: LibraryView) {
    changeSearch("");
    setSubcategory(null);
    setTag(null);
    onViewChange(next);
  }

  function toggleFavorite(pose: CameraPose) {
    const saved = favorites.some(({ id }) => id === pose.id);
    try {
      saveFavorites(
        saved
          ? favorites.filter(({ id }) => id !== pose.id)
          : [...favorites, pose],
      );
    } catch (error) {
      console.error("Could not save your Posely favourites:", error);
      onMessage("Your browser couldn’t save this favourite.");
    }
  }

  function openOwnPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    const pose: CameraPose = {
      id: `own-${Date.now()}`,
      title: "Your reference photo",
      tip: GENERIC_TIP,
      image: url,
      thumb: url,
    };
    onOpen(pose, [pose]);
  }

  const renderCard = (pose: CameraPose, list: CameraPose[]) => {
    const saved = favorites.some(({ id }) => id === pose.id);
    return (
      <article className="lib-card" key={pose.id}>
        <button
          aria-label={`Try this pose: ${pose.title}`}
          className="lib-photo"
          onClick={() => onOpen(pose, list)}
          type="button"
        >
          <img alt="" loading="lazy" src={pose.thumb} />
          <span className="lib-try">
            <Camera aria-hidden="true" size={15} /> Try it
          </span>
        </button>
        <button
          aria-label={saved ? `Remove ${pose.title} from saved` : `Save ${pose.title}`}
          aria-pressed={saved}
          className="lib-save"
          onClick={() => toggleFavorite(pose)}
          type="button"
        >
          <Heart aria-hidden="true" fill={saved ? "currentColor" : "none"} size={18} />
        </button>
        <h3>{pose.title}</h3>
        {pose.credit && (
          <a href={pose.credit.url} rel="noreferrer" target="_blank">
            {pose.credit.label}
          </a>
        )}
      </article>
    );
  };

  const subcategories =
    categories.find((category) => category.name === view)?.subcategories ?? [];
  const visible = shown.slice(0, limit);

  return (
    <section className="library-section" id="pose-library">
      <div className="lib-heading">
        <h2>
          Find a pose for <em>the moment.</em>
        </h2>
        <p>Search your trip, outfit or ride. We look in the library and across the web.</p>
      </div>

      <div className="lib-search-row">
        <form
          className="lib-search"
          onSubmit={(event) => {
            event.preventDefault();
            searchRef.current?.blur();
          }}
          role="search"
        >
          <Search aria-hidden="true" size={19} />
          <input
            aria-label="Search poses"
            enterKeyHint="search"
            maxLength={80}
            onChange={(event) => changeSearch(event.target.value)}
            placeholder="Kashmir, bike, couple, candid…"
            ref={searchRef}
            type="text"
            value={search}
          />
          {search && (
            <button
              aria-label="Clear search"
              onClick={() => {
                changeSearch("");
                searchRef.current?.focus();
              }}
              type="button"
            >
              <X size={18} />
            </button>
          )}
        </form>
        <button
          className="lib-upload"
          onClick={() => fileRef.current?.click()}
          type="button"
        >
          <ImagePlus aria-hidden="true" size={18} /> Use my own photo
        </button>
        <input
          accept="image/*"
          aria-label="Choose a reference photo"
          hidden
          onChange={openOwnPhoto}
          ref={fileRef}
          type="file"
        />
      </div>

      <div aria-label="Popular searches" className="lib-chips is-quiet" role="group">
        {QUICK_SEARCHES.map((word) => (
          <button
            aria-pressed={query === word}
            key={word}
            onClick={() => changeSearch(query === word ? "" : word)}
            type="button"
          >
            {word}
          </button>
        ))}
      </div>

      {!searching && (
        <div className="lib-filters">
          <div aria-label="Categories" className="lib-chips" role="group">
            <button
              aria-pressed={view === "All"}
              onClick={() => changeView("All")}
              type="button"
            >
              <Sparkles aria-hidden="true" size={15} /> All
            </button>
            <button
              aria-pressed={view === "Saved"}
              onClick={() => changeView("Saved")}
              type="button"
            >
              <Bookmark aria-hidden="true" size={15} /> Saved
              {favorites.length > 0 && ` (${favorites.length})`}
            </button>
            {categories.map(({ name }) => (
              <button
                aria-pressed={view === name}
                key={name}
                onClick={() => changeView(name)}
                type="button"
              >
                {name}
              </button>
            ))}
          </div>
          {subcategories.length > 0 && (
            <div aria-label={`${view} places and styles`} className="lib-chips is-sub" role="group">
              <button
                aria-pressed={subcategory === null}
                onClick={() => setSubcategory(null)}
                type="button"
              >
                Everything
              </button>
              {subcategories.map((name) => (
                <button
                  aria-pressed={subcategory === name}
                  key={name}
                  onClick={() => {
                    setSubcategory(name);
                    setLimit(PAGE_SIZE);
                  }}
                  type="button"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          {view !== "Saved" && (
            <div aria-label="Styles" className="lib-chips is-quiet" role="group">
              {poseTags.map((name) => (
                <button
                  aria-pressed={tag === name}
                  key={name}
                  onClick={() => {
                    setTag(tag === name ? null : name);
                    setLimit(PAGE_SIZE);
                  }}
                  type="button"
                >
                  {name.replace("-", " ")}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {searching && shown.length > 0 && (
        <h3 className="lib-group">
          From the Posely library <span>{shown.length}</span>
        </h3>
      )}
      {visible.length > 0 && (
        <div className="lib-grid">{visible.map((pose) => renderCard(pose, shown))}</div>
      )}
      {shown.length > limit && (
        <button
          className="button lib-more"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          type="button"
        >
          Show more poses
        </button>
      )}
      {!searching && shown.length === 0 && (
        <div className="lib-empty">
          <h3>{view === "Saved" ? "Nothing saved yet" : "No poses match these filters"}</h3>
          <p>
            {view === "Saved"
              ? "Tap the heart on any pose to keep it here."
              : "Remove a style, or search the web for it above."}
          </p>
        </div>
      )}

      {searching && (
        <div aria-busy={searchesWeb && !webResults}>
          <div className="lib-group">
            <h3>From the web</h3>
            <a href={googleImagesUrl(query)} rel="noreferrer" target="_blank">
              Search on Google <ArrowUpRight aria-hidden="true" size={15} />
            </a>
          </div>
          {searchesWeb && !webResults && (
            <div aria-label="Searching the web" className="lib-grid" role="status">
              {Array.from({ length: 8 }, (_, index) => (
                <div className="lib-skeleton" key={index} />
              ))}
            </div>
          )}
          {webResults && webResults.poses.length > 0 && (
            <div className="lib-grid">
              {webResults.poses.map((pose) => renderCard(pose, webResults.poses))}
            </div>
          )}
          {webResults?.hasMore && (
            <button
              className="button lib-more"
              disabled={loadingMore}
              onClick={loadMoreFromWeb}
              type="button"
            >
              {loadingMore ? "Loading…" : "More from the web"}
            </button>
          )}
          {(!searchesWeb || (webResults && webResults.poses.length === 0)) && (
            <p className="lib-note">
              {!searchesWeb
                ? "Type one more letter to search the web too."
                : webResults?.error || "No web photos for this one. Try a simpler word."}
            </p>
          )}
          <p className="lib-note">
            Found something on Google or Instagram? Save it to your phone, then tap “Use my own
            photo”. It stays on your device.
          </p>
        </div>
      )}
    </section>
  );
}
