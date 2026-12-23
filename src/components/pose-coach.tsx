"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import type { CameraPose } from "@/lib/pose-guide";
import type { Pose } from "@/lib/poses";
import {
  advise, faceRoll, faceSize, fit, match, profile, profileKey, subjects,
  type Scan, type Subject,
} from "@/lib/pose-match";

type Options = {
  /** The person wants AI. The model loads once and stays loaded. */
  enabled: boolean;
  /** Frames are read only while the live camera is on screen. */
  active: boolean;
  pose: CameraPose;
  catalog: Pose[];
  video: RefObject<HTMLVideoElement | null>;
  ratio: number;
  zoom: number;
  mirrored: boolean;
  turned: boolean;
  flipped: boolean;
};
type Option = { pose: CameraPose; scan: Scan; subjects: Subject[] };
export type Idea = Option & { fit: number };
export type PoseAI = {
  status: "off" | "loading" | "ready" | "failed";
  score: number | null;
  label: string;
  hint: string;
  ideas: Idea[];
  people: number;
  retry: () => void;
  more: () => void;
  register: (id: string, element: HTMLCanvasElement | null) => void;
};

type State = Omit<PoseAI, "retry" | "more" | "register">;
const LOADING: State = { status: "loading", score: null, label: "Loading AI on this device…", hint: "", ideas: [], people: 0 };
const OFF: State = { ...LOADING, status: "off", label: "" };
const SCAN = 384;
const DETAIL = 2; // Previews crop faces from a sharper copy of the same frame.
const isCouple = (pose: Pose | undefined) => !!pose?.paths.some((path) => path.category === "Couples");

function smallImage(src: string) {
  try {
    const url = new URL(src, location.href);
    if (url.hostname === "images.unsplash.com") {
      url.searchParams.set("fm", "webp");
      url.searchParams.set("q", "50");
      url.searchParams.set("w", "480");
    }
    return url.href;
  } catch {
    return src;
  }
}

/** A soft-edged copy of one live face, ready to drop onto a reference. */
function faceTile(source: HTMLCanvasElement, face: Subject["face"], size: number) {
  const tile = document.createElement("canvas");
  const side = Math.max(8, Math.round(size));
  tile.width = tile.height = side;
  const ctx = tile.getContext("2d");
  if (!ctx) return tile;
  const crop = faceSize(face)*1.35*DETAIL;
  const [x, y] = [face[2][0]*DETAIL, face[2][1]*DETAIL];
  ctx.drawImage(source, x-crop/2, y-crop*.58, crop, crop, 0, 0, side, side);
  ctx.globalCompositeOperation = "destination-in";
  ctx.translate(side/2, side/2);
  ctx.scale(.82, 1);
  const fade = ctx.createRadialGradient(0, 0, side*.28, 0, 0, side*.5);
  fade.addColorStop(0, "#000");
  fade.addColorStop(1, "#0000");
  ctx.fillStyle = fade;
  ctx.fillRect(-side, -side, side*2, side*2);
  return tile;
}

/** Draws the reference photo with the live faces placed over the reference faces. */
function drawCard(card: HTMLCanvasElement, idea: Idea, photo: HTMLImageElement | undefined,
  source: HTMLCanvasElement, live: Subject[], flipped: boolean) {
  const ctx = card.getContext("2d");
  if (!ctx) return;
  const { width: cw, height: ch } = card;
  const box = idea.pose.guide?.box ?? { x: 0, y: 0, w: 1, h: 1 };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#1d241f";
  ctx.fillRect(0, 0, cw, ch);
  let place: (x: number, y: number) => [number, number];
  let scale: number;
  const ready = photo?.complete && photo.naturalWidth;
  if (ready && !photo.dataset.cutout) {
    // Show the whole person and as much of their scene as fits the card.
    const W = photo.naturalWidth, H = photo.naturalHeight;
    const bw = box.w*W, bh = box.h*H;
    const s = Math.max(cw/W, ch/H, Math.min(cw/(bw*1.15), ch/(bh*1.1)));
    const vw = cw/s, vh = ch/s;
    const sx = Math.min(Math.max(0, box.x*W+bw/2-vw/2), Math.max(0, W-vw));
    const sy = Math.min(Math.max(0, box.y*H+bh/2-vh/2), Math.max(0, H-vh));
    ctx.drawImage(photo, sx, sy, vw, vh, 0, 0, cw, ch);
    scale = bw/idea.scan.w*s;
    place = (x, y) => [(box.x*W + x/idea.scan.w*bw - sx)*s, (box.y*H + y/idea.scan.h*bh - sy)*s];
  } else {
    scale = Math.min(cw/idea.scan.w, ch/idea.scan.h);
    place = (x, y) => [(x-idea.scan.w/2)*scale + cw/2, (y-idea.scan.h/2)*scale + ch/2];
    // The cutout has the same coordinates as the landmarks.
    if (ready) ctx.drawImage(photo, cw/2-idea.scan.w*scale/2, ch/2-idea.scan.h*scale/2, idea.scan.w*scale, idea.scan.h*scale);
  }
  idea.subjects.forEach(({ face }, i) => {
    const person = live[flipped ? live.length-1-i : i];
    if (!person) return;
    const size = faceSize(face)*scale*1.45;
    const [x, y] = place(face[2][0], face[2][1]);
    const roll = Math.max(-.6, Math.min(.6, faceRoll(face)-faceRoll(person.face)));
    ctx.save();
    ctx.translate(x, y - size*.08);
    ctx.rotate(roll);
    ctx.drawImage(faceTile(source, person.face, size), -size/2, -size/2, size, size);
    ctx.restore();
  });
}

export function usePoseAI(options: Options): PoseAI {
  const [state, setState] = useState<State>(LOADING);
  const [attempt, setAttempt] = useState(0);
  const cards = useRef(new Map<string, HTMLCanvasElement>());
  const moreRef = useRef(false);
  const current = useEffectEvent(() => options);
  const { enabled } = options;

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let timer = 0, started = 0;
    let worker: Worker | undefined;
    const controller = new AbortController();
    const canvas = document.createElement("canvas");
    const detail = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const detailContext = detail.getContext("2d");
    const refs = new Map<string, Subject[]>();
    const photos = new Map<string, HTMLImageElement>();
    let options: Option[] = [];
    let previous: number | null = null, scoreKey = "";
    let hint = "", hintAt = 0;
    let ideas: Idea[] = [], ideasKey = "", seenKey = "", seenAt = 0;
    let shown = new Set<string>();

    function fail() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      worker?.terminate();
      controller.abort();
      setState({ status: "failed", score: null, label: "AI unavailable. You can still use the guide.", hint: "", ideas: [], people: 0 });
    }

    async function send(id: string) {
      const frame = await createImageBitmap(canvas);
      if (stopped) return frame.close();
      timer = window.setTimeout(fail, 15000);
      worker!.postMessage({ id, frame }, [frame]);
    }

    async function tick() {
      if (stopped || !context || !detailContext) return;
      const { video, pose, ratio, zoom, turned, mirrored, active } = current();
      const v = video.current;
      if (!active || document.hidden || !v || v.readyState < 2 || !v.videoWidth) {
        timer = window.setTimeout(run, 300);
        return;
      }
      if (!refs.has(pose.id)) {
        // Uploaded, personal and web references are analysed once in memory.
        refs.set(pose.id, []);
        setState((s) => ({ ...s, label: "Reading this pose…", score: null, hint: "" }));
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.src = smallImage(pose.image);
        try {
          await image.decode();
          if (stopped) return;
          const scale = 440/Math.max(image.width, image.height);
          canvas.width = Math.round(image.width*scale);
          canvas.height = Math.round(image.height*scale);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          return await send(pose.id);
        } catch { timer = window.setTimeout(run, 100); return; }
      }
      started = performance.now();
      const w = Math.min(v.videoWidth, v.videoHeight*ratio)/zoom, h = w/ratio;
      const scale = SCAN/Math.max(w, h);
      for (const [target, ctx, k] of [[canvas, context, 1], [detail, detailContext, DETAIL]] as const) {
        target.width = Math.round((turned ? h : w)*scale*k);
        target.height = Math.round((turned ? w : h)*scale*k);
        ctx.translate(target.width/2, target.height/2);
        if (turned) ctx.rotate(-Math.PI/2);
        if (mirrored) ctx.scale(-1, 1);
        ctx.drawImage(v, (v.videoWidth-w)/2, (v.videoHeight-h)/2, w, h,
          -w*scale*k/2, -h*scale*k/2, w*scale*k, h*scale*k);
      }
      await send("");
    }
    function run() { void tick().catch(fail); }

    function photoFor(idea: Idea) {
      let photo = photos.get(idea.pose.id);
      if (!photo) {
        photo = new Image();
        photo.crossOrigin = "anonymous";
        photo.decoding = "async";
        photo.src = smallImage(idea.pose.image);
        const cutout = idea.pose.guide?.cutout;
        photo.onerror = () => {
          if (!cutout || photo!.dataset.cutout) return;
          photo!.dataset.cutout = "1";
          photo!.src = cutout;
        };
        photos.set(idea.pose.id, photo);
      }
      return photo;
    }

    function rank(live: Subject[], key: string, flipped: boolean, chosen: string) {
      const me = profile(live, canvas.width, canvas.height);
      const scored: Idea[] = [];
      for (const o of options) {
        if (o.pose.id === chosen || o.subjects.length !== live.length) continue;
        const value = fit(live, me, o.subjects, o.scan, flipped);
        if (value !== null) scored.push({ ...o, fit: value });
      }
      scored.sort((a, b) => b.fit-a.fit);
      if (key !== ideasKey) shown = new Set();
      const picked: Idea[] = [];
      // Skip near-duplicates so the three ideas are actually different.
      for (const pass of [true, false]) {
        for (const idea of scored) {
          if (picked.length === 3) break;
          if (picked.includes(idea) || (pass && shown.has(idea.pose.id))) continue;
          if (pass && picked.some((p) => (match(p.subjects, idea.subjects) ?? 0) >= 90)) continue;
          picked.push(idea);
        }
      }
      picked.forEach((idea) => shown.add(idea.pose.id));
      if (shown.size >= scored.length) shown = new Set(picked.map((idea) => idea.pose.id));
      ideas = picked;
      ideasKey = key;
    }

    function update(live: Subject[]) {
      const { pose, flipped, catalog } = current();
      const ref = refs.get(pose.id) ?? [];
      const pair = ref.length === 2 || isCouple(catalog.find((p) => p.id === pose.id));
      const faceOnly = !live[0]?.body || !ref[0]?.body;
      const target = faceOnly ? ref.map(({ face }) => ({ face })) : ref;
      const raw = match(live, target, flipped);
      const now = performance.now();
      const key = pose.id+":"+flipped+":"+faceOnly;
      previous = raw === null || previous === null || key !== scoreKey ? raw : previous*.55+raw*.45;
      scoreKey = key;
      const label = !live.length ? "Step into view" :
        pair && live.length < 2 ? "Bring both people into view" :
        !ref.length || (pair && ref.length < 2) ? "No clear match for this guide" :
        live.length !== ref.length ? `This pose is for ${ref.length === 2 ? "two people" : "one person"}` :
        previous === null ? "Show more of your body" :
        faceOnly ? "Face alignment" : "Pose match";
      const score = label.endsWith("alignment") || label.endsWith("match") ? Math.round(previous!) : null;
      // Hints change at most about once a second so they can be read.
      if (score === null) hint = "";
      else if (now-hintAt > 1100) {
        hint = score >= 88 ? "Hold it, looks great" : advise(live, target, flipped) ?? "Almost there";
        hintAt = now;
      }

      // Suggestions follow the scene (who's in frame and how), not every movement.
      const people = live.length;
      const scene = profileKey(profile(live, canvas.width, canvas.height))+":"+flipped;
      if (scene !== seenKey) { seenKey = scene; seenAt = now; }
      const settled = now-seenAt > 900;
      const wanted = people > 0 && !(pair && people < 2);
      if (wanted && options.length && (moreRef.current || (settled && scene !== ideasKey) || !ideas.length)) {
        moreRef.current = false;
        rank(live, scene, flipped, pose.id);
      } else if (!wanted && ideas.length && settled) {
        ideas = [];
        ideasKey = "";
      }
      for (const idea of ideas) {
        const card = cards.current.get(idea.pose.id);
        if (card) drawCard(card, idea, photoFor(idea), detail, live, flipped);
      }
      setState({ status: "ready", score, label, hint, ideas, people });
    }

    async function start() {
      if (!context || !window.createImageBitmap || !window.Worker) return fail();
      worker = new Worker("/pose-worker.js");
      worker.onerror = fail;
      timer = window.setTimeout(fail, 45000);
      const index = fetch("/pose-points.json", { signal: controller.signal }).then((r) => r.json()).catch(() => ({}));
      worker.onmessage = async ({ data }) => {
        clearTimeout(timer);
        if (stopped || data.error) return fail();
        if (data.ready) {
          const points: Record<string, Scan> = await index;
          if (stopped) return;
          for (const pose of current().catalog) {
            const scan = points[pose.id];
            if (!scan || pose.guide?.cutout !== "/guides/"+pose.id+".webp") continue;
            const found = subjects(scan);
            const couple = isCouple(pose);
            if (!found.length || (couple && found.length !== 2)) continue;
            refs.set(pose.id, found);
            if (couple || (found.length === 1 && !pose.paths.some((p) => p.category === "Groups"))) {
              options.push({ pose, scan, subjects: found });
            }
          }
          setState((s) => ({ ...s, status: "ready", label: "Step into view" }));
        } else if (data.id) refs.set(data.id, subjects(data));
        else update(subjects(data));
        // One frame in flight. Skip any missed intervals instead of queuing stale frames.
        const delay = Math.max(12, 165 - (performance.now() - started));
        timer = window.setTimeout(run, data.ready || data.id ? 0 : delay);
      };
    }
    void start().catch(fail);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
      worker?.terminate();
      canvas.width = detail.width = 0;
      options = [];
      setState(LOADING);
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((a) => a+1), []);
  const more = useCallback(() => { moreRef.current = true; }, []);
  const register = useCallback((id: string, element: HTMLCanvasElement | null) => {
    if (element) cards.current.set(id, element);
    else cards.current.delete(id);
  }, []);
  return { ...(enabled ? state : OFF), retry, more, register };
}

const tone = (score: number) => score >= 85 ? "is-good" : score >= 60 ? "is-close" : "is-far";

/** Live score shown on the viewfinder. */
export function MatchBadge({ ai, low }: { ai: PoseAI; low?: boolean }) {
  if (ai.status === "off") return null;
  return <div className={`coach-badge${low ? " is-low" : ""}${ai.score === null ? "" : " " + tone(ai.score)}`}
    role="status" aria-live="polite">
    {ai.score === null ? <span className="coach-badge-text"><Sparkles aria-hidden="true" size={14} /> {ai.label}</span> : <>
      <b>{ai.score}%</b>
      <span><small>{ai.label}</small>{ai.hint}</span>
    </>}
  </div>;
}

type PanelProps = {
  ai: PoseAI;
  pose: CameraPose;
  original: CameraPose;
  flipped: boolean;
  choose: (pose: CameraPose) => void;
  setEnabled: (on: boolean) => void;
};

/** Suggestions with the live faces, in the AI tab. */
export function PoseIdeas({ ai, pose, original, flipped, choose, setEnabled }: PanelProps) {
  if (ai.status === "off") return <div className="coach">
    <div className="coach-status">
      <strong>AI Match is off</strong>
      <button type="button" onClick={() => setEnabled(true)}>Turn on</button>
    </div>
    <p>Scores your pose live and suggests poses that suit the people in frame. Runs on this device.</p>
  </div>;
  return <div className="coach">
    <div className="coach-status">
      <strong>{ai.status === "ready" && ai.ideas.length ? `Poses for ${ai.people === 2 ? "you two" : "you"}` : ai.label}</strong>
      <span className="coach-actions">
        {ai.status === "failed" && <button type="button" onClick={ai.retry}>Retry</button>}
        {pose.id !== original.id &&
          <button type="button" onClick={() => choose(original)}>Back to my pose</button>}
        {ai.ideas.length > 0 && <button type="button" onClick={ai.more} aria-label="Show other ideas">
          <RefreshCw aria-hidden="true" size={13} /> More
        </button>}
        <button type="button" onClick={() => setEnabled(false)}>Turn off</button>
      </span>
    </div>
    {ai.ideas.length ? <div className="coach-ideas" aria-label="Poses that suit you, with your face">
      {ai.ideas.map((idea) => <button key={idea.pose.id} type="button" onClick={() => choose(idea.pose)}
        aria-label={`Use ${idea.pose.title}, ${idea.fit}% fit`} title={idea.pose.title}>
        <canvas width={180} height={240} ref={(el) => ai.register(idea.pose.id, el)}
          style={{ transform: flipped ? "scaleX(-1)" : undefined }} />
        <em>{idea.fit}% fit</em>
        <small>{idea.pose.title}</small>
      </button>)}
    </div> : <p>{ai.status === "ready"
      ? "Step into view. Ideas that suit you appear here, with your face in them. Nothing leaves this device."
      : "Your camera stays on this device. Nothing is uploaded."}</p>}
  </div>;
}
