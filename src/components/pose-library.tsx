"use client";
/* eslint-disable @next/next/no-img-element -- photos come from many remote hosts */

import "./pose-library.css";
import { PoseCamera } from "./pose-camera";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Camera,
  Heart,
  ImagePlus,
  Search,
  ArrowLeft,
  LayoutGrid,
  X,
} from "lucide-react";
import { buildCatalog, type PublicEdit } from "@/lib/builtins";
import { defaults, labels, organize, type Directory } from "@/lib/categories";
import { rememberPoint, takeReturnPoint, type WebResults, type ReturnPoint } from "@/lib/pose-return";
import { track } from "@/lib/activity";
import { api } from "@/lib/api";
import { type Upload, toPose } from "@/lib/catalog";
import { saveFavorites, useFavorites } from "@/lib/favorites";
import type { CameraPose } from "@/lib/pose-guide";
import {
  matchesSearch,
  poses,
  poseTags,
  thumbnailSrcSet,
  type Pose,
  type PoseTag,
} from "@/lib/poses";
import {
  GENERIC_TIP,
  googleImagesUrl,
  searchWeb,
  webPhotoToPose,
} from "@/lib/web-search";

export type LibraryView = string;
const covers: Record<string, string> = {
  Solo: "easy-portrait", Couples: "just-us", Travel: "goa-waterline", India: "jaipur-arch-drape",
  Groups: "friends-hill-jump", Lifestyle: "saree-sun-flare", Rides: "bike-lean-mountain-cafe",
  Occasions: "couple-riverside-wedding", Urban: "evening-jeans",
};
const PAGE_SIZE = 12;
const SEARCH_DELAY_MS = 700;

type PoseLibraryProps = {
  signedIn: boolean;
  onSignIn?: () => void;
  view: LibraryView;
  onViewChange?: (view: LibraryView) => void;
  profile?: boolean;
  onMessage: (message: string) => void;
};

export function PoseLibrary({
  signedIn, onSignIn,
  view,
  onViewChange,
  profile = false,
  onMessage,
}: PoseLibraryProps) {
  const [camera, setCamera] = useState<{ pose: CameraPose; morePoses: CameraPose[] } | null>(null);
  const onOpen = useCallback((pose: CameraPose, morePoses: CameraPose[]) => {
    if (!signedIn) return;
    track("pose_open", pose.id);
    setCamera({ pose, morePoses });
  }, [signedIn]);

  const [resume, setResume] = useState<ReturnPoint | null>(null);
  const savedPoses = useFavorites();
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [subcategory, setSubcategory] = useState<string | null>(null);
  const [tag, setTag] = useState<PoseTag | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [web, setWeb] = useState<WebResults | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [audience, setAudience] = useState("All");
  const [groups, setGroups] = useState(defaults);
  const [uploads, setUploads] = useState<Pose[]>([]);
  const [changes, setChanges] = useState<PublicEdit[]>();
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    let version = 0;
    async function load() {
      const generation = ++version;
      try {
        const [edits, directory, uploads] = await Promise.all([
          api<PublicEdit[]>("builtins"),
          api<Directory>("categories"),
          api<Upload[]>("poses").catch(() => null),
        ]);
        if (active && generation === version) {
          setChanges(edits);
          setGroups(directory.groups);
          if (uploads) setUploads(uploads.map(toPose));
          setUnavailable(!uploads);
        }
      } catch {
        if (active) setUnavailable(true);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => { active = false; window.removeEventListener("focus", load); };
  }, []);
  const catalog = useMemo(() => {
    const names = labels(groups);
    return buildCatalog(changes ?? [], uploads)
      .map(pose => organize(pose, names))
      .filter(pose => audience === "All" || pose.audience === audience || pose.audience === "Both");
  }, [changes, uploads, groups, audience]);
  const favorites = useMemo(() => {
    const byId = new Map(catalog.map(p => [p.id, p]));
    return savedPoses.flatMap(pose => {
      const current = byId.get(pose.id);
      if (current) return [current];
      if (pose.id.startsWith("library-") || pose.id.startsWith("upload-") || poses.some(p => p.id === pose.id)) return [];
      return audience === "All" ? [pose] : [];
    });
  }, [savedPoses, catalog, audience]);
  const query = search.trim();
  const searching = query.length > 0;
  const searchesWeb = !profile && audience === "All" && query.length >= 3;
  const webResults = web?.query === query ? web : null;

  const shown = useMemo<CameraPose[]>(() => {
    if (profile) return favorites.filter(pose =>
      !query || [pose.title, pose.tip].join(" ").toLowerCase().includes(query.toLowerCase()));
    if (searching) return catalog.filter((pose) => matchesSearch(pose, query));
    if (view === "Saved") return favorites;
    return catalog.filter(
      (pose) =>
        (view === "All" ||
          pose.paths.some(
            (path) =>
              path.category === view &&
              (!subcategory || path.subcategory === subcategory),
          )) &&
        (!tag || pose.tags.includes(tag)),
    );
  }, [catalog, favorites, profile, query, searching, subcategory, tag, view]);

  useEffect(() => {
    if (!searchesWeb || webResults) return;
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
  }, [query, searchesWeb, webResults]);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (document.querySelector(".cam") || event.key !== "/" || target.closest("input, textarea, [role=dialog]")) {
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

  function changeView(next: LibraryView, section: string | null = null) {
    changeSearch("");
    setSubcategory(section);
    document.getElementById("pose-library")?.scrollIntoView();
    setTag(null);
    onViewChange?.(next);
  }

  function requireSignIn(id: string) {
    track("try_click", id);
    if (signedIn) return false;
    const point = { id, view, search, subcategory, tag, audience, limit, web: webResults,
      top: window.scrollY };
    rememberPoint(point);
    onSignIn?.();
    return true;
  }

  useEffect(() => {
    if (!signedIn || profile) return;
    const frame = requestAnimationFrame(() => {
      const point = takeReturnPoint();
      if (!point) return;
      onViewChange?.(point.view);
      setSearch(point.search);
      setSubcategory(point.subcategory);
      setTag(point.tag);
      setAudience(point.audience);
      setLimit(point.limit);
      setWeb(point.web);
      setResume(point);
    });
    return () => cancelAnimationFrame(frame);
  }, [signedIn, onViewChange, profile]);

  useEffect(() => {
    if (!signedIn || !resume || (!changes && !unavailable)) return;
    const frame = requestAnimationFrame(() => {
      setResume(null);
      window.scrollTo({ top: resume.top, behavior: "instant" });
      if (resume.id === "personal") {
        // A file picker needs a fresh user gesture after an OAuth redirect.
        document.querySelector<HTMLButtonElement>(".lib-upload")?.focus();
        onMessage("Signed in. Tap Use my own photo to choose your reference.");
        return;
      }
      const list = shown.some(p => p.id === resume.id) ? shown : resume.web?.poses ?? [];
      const pose = list.find(p => p.id === resume.id);
      if (pose) onOpen(pose, list);
      else onMessage("That pose is unavailable. Please choose another one.");
    });
    return () => cancelAnimationFrame(frame);
  }, [signedIn, resume, changes, unavailable, shown, onOpen, onMessage]);

  function toggleFavorite(pose: CameraPose) {
    const saved = favorites.some(({ id }) => id === pose.id);
    try {
      saveFavorites(
        saved
          ? savedPoses.filter(({ id }) => id !== pose.id)
          : [...savedPoses, pose],
      );
      track(saved ? "unfavorite" : "favorite", pose.id);
    } catch (error) {
      console.error("Could not save your Picshow favourites:", error);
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
          onClick={() => { if (!requireSignIn(pose.id)) onOpen(pose, list); }}
          type="button"
        >
          <img
            alt=""
            decoding="async"
            loading="lazy"
            sizes="(max-width: 680px) 46vw, (max-width: 960px) 30vw, 210px"
            src={pose.thumb}
            srcSet={thumbnailSrcSet(pose.thumb)}
          />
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

  const exploring = view === "Explore" && !searching;
  const current = groups.find(group => group.id === view);
  const selfie = groups.find(group => group.id === "Couples")?.children.find(child => child.id === "Selfies");
  const collections = [
    ...(selfie ? [{ id: "Couples", name: selfie.name === "Selfies" ? "Couple selfies" : selfie.name,
      section: selfie.id, cover: "selfie-1794068298746" }] : []),
    ...groups.map(c => ({ id: c.id, name: c.name, section: undefined, cover: covers[c.id] })),
  ];
  const subcategories = current?.children.filter(({ id: name }) => catalog.some(pose => pose.paths.some(
      path => path.category === view && path.subcategory === name
    ))) ?? [];
  const styles = poseTags.filter(style => catalog.some(pose =>
    pose.tags.includes(style) && (view === "All" || pose.paths.some(path =>
      path.category === view && (!subcategory || path.subcategory === subcategory)
    ))
  ));
  const visible = shown.slice(0, limit);

  return (
    <section className="library-section" id="pose-library">
      <div className="lib-heading">
        {profile ? <><h2>Saved <em>poses</em></h2>
          <p>{unavailable ? "Could not load all saved poses." : !changes ? "Loading saved poses..." :
            favorites.length + (favorites.length === 1 ? " pose" : " poses") + " saved in this browser."}</p></> : <>
        <h2>
          Explore the <em>pose library.</em>
        </h2>
        <p>{unavailable ? "Library changes unavailable. Refresh to retry." : !changes ?
          "Loading the library..." : "Pick a collection or search " + catalog.length + " poses."}</p></>}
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
            aria-label={profile ? "Search saved poses" : "Search poses"}
            enterKeyHint="search"
            maxLength={80}
            onChange={(event) => changeSearch(event.target.value)}
            placeholder={profile ? "Search your saved poses" : "Couple selfie, Kashmir, saree…"}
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
        {!profile && <>
        <button
          className="lib-upload"
          onClick={() => { if (!requireSignIn("personal")) fileRef.current?.click(); }}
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
        </>}
      </div>

      {!profile && <>
      <div className="lib-chips audience-filter" role="group" aria-label="Filter poses by audience">
        {["All", "Male", "Female"].map(option => (
          <button key={option} aria-pressed={audience === option} onClick={() => {
            setAudience(option);
            setLimit(PAGE_SIZE);
            setTag(null);
            setSubcategory(null);
          }}>{option}</button>
        ))}
      </div>
      {!searching && (
        <div className="collection-bar">
          {exploring ? <h3>Collections</h3> : (
            <button onClick={() => changeView("Explore")}><ArrowLeft size={16} /> Collections</button>
          )}
          <button aria-pressed={view === "All"} onClick={() => changeView("All")}>
            <LayoutGrid size={15} /> All poses
          </button>
          <button aria-pressed={view === "Saved"} onClick={() => changeView("Saved")}>
            <Bookmark size={15} /> Saved {favorites.length || ""}
          </button>
        </div>
      )}
      </>}
      {exploring ? (
        <div className="collections">
          {collections.map(({ id: name, name: title, cover, section }) => {
            const items = catalog.filter(pose => pose.paths.some(path =>
              path.category === name && (!section || path.subcategory === section)
            ));
            const photo = items.find(pose => pose.id === cover) ?? items[0];
            if (!photo) return null;
            return (
              <button key={name + "/" + (section ?? "")} className="collection" onClick={() => changeView(name, section)}>
                <img
                  alt=""
                  decoding="async"
                  loading="lazy"
                  sizes="(max-width: 680px) 46vw, (max-width: 960px) 30vw, 210px"
                  src={photo.thumb}
                  srcSet={thumbnailSrcSet(photo.thumb)}
                />
                <ArrowUpRight size={32} />
                <strong>{title}</strong>
                <span>{items.length} {items.length === 1 ? "pose" : "poses"}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <>
        {!profile && !searching && (
          <div className="lib-filters">
            <h3 className="lib-group">{view === "All" ? "All poses" : current?.name ?? "Saved"} <span>{shown.length} poses</span></h3>
          {subcategories.length > 0 && (
            <div aria-label={`${view} places and styles`} className="lib-chips is-sub" role="group">
              <button
                aria-pressed={subcategory === null}
                onClick={() => changeView(view)}
                type="button"
              >
                Everything
              </button>
              {subcategories.map(({ id: name, name: label }) => (
                <button
                  aria-pressed={subcategory === name}
                  key={name}
                  onClick={() => {
                    setSubcategory(name);
                    setTag(null);
                    setLimit(PAGE_SIZE);
                  }}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {view !== "Saved" && (
            <div aria-label="Styles" className="lib-chips is-quiet" role="group">
              {styles.map((name) => (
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

      {!profile && searching && shown.length > 0 && (
        <h3 className="lib-group">
          From the Picshow library <span>{shown.length}</span>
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
      {profile && searching && !shown.length && changes && <p className="lib-empty">No saved poses match your search.</p>}
      {!searching && !!changes && shown.length === 0 && (
        <div className="lib-empty">
          <h3>{view === "Saved" ? "Nothing saved yet" : "No poses match these filters"}</h3>
          <p>
            {view === "Saved"
              ? "Tap the heart on any pose to keep it here."
              : "Remove a style, or search the web for it above."}
          </p>
        </div>
      )}

      {searching && audience !== "All" && (
        <p className="lib-note">{!shown.length && "No matching poses. "}Choose All to include web results.</p>
      )}
      {!profile && searching && audience === "All" && (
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
        </>
      )}
      {signedIn && camera && (
        <PoseCamera catalog={catalog} pose={camera.pose} morePoses={camera.morePoses}
          saved={savedPoses.some(p => p.id === camera.pose.id)}
          onFavorite={() => toggleFavorite(camera.pose)}
          onClose={() => setCamera(null)}
          onPoseChange={pose => onOpen(pose, camera.morePoses)} />
      )}
    </section>
  );
}
