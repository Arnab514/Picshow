"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import type { CameraPose } from "@/lib/pose-guide";
import type { Pose } from "@/lib/poses";
import { faceSize, match, subjects, type Scan, type Subject } from "@/lib/pose-match";

type Props = {
  pose: CameraPose;
  catalog: Pose[];
  video: RefObject<HTMLVideoElement | null>;
  ratio: number;
  zoom: number;
  mirrored: boolean;
  turned: boolean;
  flipped: boolean;
  choose: (pose: CameraPose) => void;
};
type Option = { pose: CameraPose; scan: Scan; subjects: Subject[] };
type Suggestion = Option & { score: number };

function preview(canvas: HTMLCanvasElement, option: Option, source: HTMLCanvasElement, live: Subject[], flipped: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = Math.min(canvas.width/option.scan.w, canvas.height/option.scan.h);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  option.subjects.forEach(({face}, i) => {
    const person = live[flipped ? live.length-1-i : i];
    if (!person) return;
    const size = faceSize(person.face)*1.25;
    const radius = Math.max(10, faceSize(face)*scale*.65);
    const x = (face[2][0]-option.scan.w/2)*scale + canvas.width/2;
    const y = (face[2][1]-option.scan.h/2)*scale + canvas.height/2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.clip();
    ctx.drawImage(source,person.face[2][0]-size/2,person.face[2][1]-size*.6,size,size,
      x-radius,y-radius,radius*2,radius*2);
    ctx.restore();
  });
}

export function PoseCoach(props: Props) {
  const [original] = useState(props.pose);
  const [text, setText] = useState("Loading AI on this device…");
  const [ideas, setIdeas] = useState<Suggestion[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const elements = useRef(new Map<string,HTMLCanvasElement>());
  const current = useEffectEvent(() => props);

  useEffect(() => {
    let stopped = false;
    let timer = 0, started = 0;
    let worker: Worker | undefined;
    const controller = new AbortController();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const refs = new Map<string, Subject[]>();
    let options: Option[] = [];
    let lastRank = -Infinity, lastId = "", previous: number | null = null;
    let selected: Suggestion[] = [];

    function fail() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      worker?.terminate();
      controller.abort();
      setIdeas([]);
      setFailed(true);
      setText("AI unavailable. You can still use the guide.");
    }

    async function send(id: string) {
      const frame = await createImageBitmap(canvas);
      if (stopped) return frame.close();
      timer = window.setTimeout(fail, 15000);
      worker!.postMessage({ id, frame }, [frame]);
    }

    async function tick() {
      if (stopped || !context) return;
      const { video, pose, ratio, zoom, turned, mirrored } = current();
      const v = video.current;
      if (document.hidden || !v || v.readyState < 2 || !v.videoWidth) {
        timer = window.setTimeout(run, 300);
        return;
      }
      if (!refs.has(pose.id)) {
        // Uploaded, personal and web references are analysed once in memory.
        refs.set(pose.id, []);
        setText("Reading this pose…");
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.src = pose.image;
        try {
          await image.decode();
          if (stopped) return;
          const scale = 440/Math.max(image.width,image.height);
          canvas.width = Math.round(image.width*scale);
          canvas.height = Math.round(image.height*scale);
          context.drawImage(image,0,0,canvas.width,canvas.height);
          return await send(pose.id);
        } catch { timer = window.setTimeout(run, 100); return; }
      }
      started = performance.now();
      const w = Math.min(v.videoWidth, v.videoHeight*ratio)/zoom, h = w/ratio;
      const scale = 384/Math.max(w,h);
      canvas.width = Math.round((turned ? h : w)*scale);
      canvas.height = Math.round((turned ? w : h)*scale);
      context.translate(canvas.width/2,canvas.height/2);
      if (turned) context.rotate(-Math.PI/2);
      if (mirrored) context.scale(-1,1);
      context.drawImage(v,(v.videoWidth-w)/2,(v.videoHeight-h)/2,w,h,-w*scale/2,-h*scale/2,w*scale,h*scale);
      await send("");
    }
    function run() { void tick().catch(fail); }

    function update(live: Subject[]) {
      const { pose, flipped } = current();
      const ref = refs.get(pose.id) ?? [];
      const pair = ref.length === 2 ||
        current().catalog.find(p => p.id === pose.id)?.paths.some(path => path.category === "Couples");
      const faceOnly = !live[0]?.body || !ref[0]?.body;
      const score = match(live,faceOnly ? ref.map(({face}) => ({face})) : ref,flipped);
      const now = performance.now();
      const key = pose.id + ":" + flipped + ":" + faceOnly;
      const changed = lastId !== key;
      previous = score === null || previous === null || changed ? score : previous*.55+score*.45;
      lastId = key;
      setText(!live.length ? "Step into view" :
        pair && live.length < 2 ? "Bring both people into view" :
        !ref.length || (pair && ref.length < 2) ? "No clear match for this guide" :
        live.length !== ref.length ? "Frame one person for this pose" :
        previous === null ? "Show more of your body" :
        Math.round(previous) + "% " + (faceOnly ? "face alignment" : "pose match"));
      if (changed || now-lastRank > 1800 || (selected[0]?.subjects.length ?? 0) !== live.length) {
        const ranked: Suggestion[] = [];
        for (const o of options) {
          if ((pair && live.length < 2) || pose.id === o.pose.id || o.subjects.length !== live.length || !live.length) continue;
          const score = match(live,o.subjects,flipped) ??
            match(live,o.subjects.map(({face}) => ({face})),flipped);
          if (score !== null) ranked.push({...o,score});
        }
        selected = ranked.sort((a,b) => b.score-a.score).slice(0,3);
        setIdeas(selected);
        lastRank = now;
      }
      for (const idea of selected) {
        const element = elements.current.get(idea.pose.id);
        if (element) preview(element,idea,canvas,live,flipped);
      }
    }

    async function start() {
      if (!context || !window.createImageBitmap || !window.Worker) return fail();
      worker = new Worker("/pose-worker.js");
      worker.onerror = fail;
      timer = window.setTimeout(fail, 45000);
      const index = fetch("/pose-points.json",{signal:controller.signal}).then(r => r.json()).catch(() => ({}));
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
            const couple = pose.paths.some(path => path.category === "Couples");
            if (!found.length || (couple && found.length !== 2)) continue;
            refs.set(pose.id,found);
            if (couple || (found.length === 1 && !pose.paths.some(p => p.category === "Groups"))) {
              options.push({pose,scan,subjects:found});
            }
          }
        } else if (data.id) refs.set(data.id,subjects(data));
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
      canvas.width = 0;
      options = [];
    };
  }, [attempt]);

  return <div className="coach">
    <div className="coach-status">
      <strong>{text}</strong>
      {failed && <button onClick={() => {setFailed(false);setText("Loading…");setAttempt(a=>a+1);}}>Retry</button>}
      {props.pose.id !== original.id &&
        <button onClick={() => props.choose(original)}>Original</button>}
    </div>
    {ideas.length ? <div className="coach-ideas" aria-label="Live pose previews">
      {ideas.map(idea => <button key={idea.pose.id} onClick={() => props.choose(idea.pose)}
        aria-label={"Try "+idea.pose.title} title={idea.pose.title}>
        <span style={{ transform: props.flipped ? "scaleX(-1)" : undefined }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={idea.pose.guide?.cutout} alt="" />
          <canvas width={144} height={124} ref={el => {
            if (el) elements.current.set(idea.pose.id,el);
            else elements.current.delete(idea.pose.id);
          }} />
        </span>
        <small>{idea.pose.title}</small>
      </button>)}
    </div> : <p>Estimates use visible landmarks. Live previews stay on this device. Close AI to stop.</p>}
  </div>;
}
