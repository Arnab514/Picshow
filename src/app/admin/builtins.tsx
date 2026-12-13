"use client";
/* eslint-disable @next/next/no-img-element -- local previews and remote photos */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { applyEdit, original, type Edit } from "@/lib/builtins";
import type { PoseGuide } from "@/lib/pose-guide";
import { optimize } from "@/lib/optimize";
import { AudienceField, deletePose } from "./management";
import { labels, organize, type Group } from "@/lib/categories";
import { matchesSearch, poses, poseTags } from "@/lib/poses";

type Result = { edit: Edit | null; warning: string };

export function Builtins({ groups, onPending }: { groups: Group[]; onPending: () => void }) {
  const [rows, setRows] = useState<Edit[]>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<Edit>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState<File>();
  const [ready, setReady] = useState<{ photo: Blob; url: string; guide: PoseGuide }>();
  const [processingError, setProcessingError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [useOriginal, setUseOriginal] = useState(false);

  useEffect(() => {
    let active = true;
    api<Edit[]>("admin/builtins").then(data => {
      if (active) setRows(data);
    }).catch(reason => { if (active) setMessage(reason.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [selected]);

  function chooseImage(next?: File) {
    setImage(next);
    setReady(undefined);
    setProcessingError("");
    setError("");
    setUseOriginal(false);
  }

  useEffect(() => {
    if (!image) return;
    let active = true;
    let url = "";
    async function prepare(file: File) {
      const photo = await optimize(file);
      if (!active) return;
      url = URL.createObjectURL(photo);
      const { createGuide } = await import("@/lib/pose-cutout");
      const guide = await createGuide(url);
      if (!guide.cutout || !guide.outline)
        throw new Error("No guide produced. Check your connection or choose a clearer photo of a person.");
      if (active) setReady({ photo, url, guide });
    }
    prepare(image).catch(reason => {
      if (active) setProcessingError(reason instanceof Error ? reason.message : "Cannot prepare the guide.");
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [image]);

  const edits = new Map(rows?.map(row => [row.id, row]));
  const additions = (rows ?? []).filter(row => row.id.startsWith("library-"));
  const names = labels(groups);
  const items = [...additions.map(details => ({ details, pose: applyEdit(undefined, details) })),
    ...poses.map(source => {
    const row = edits.get(source.id);
    return { details: row ?? original(source), pose: row ? applyEdit(source, row) : source };
  })].filter(item => item.details.state !== "deleted")
    .map(item => ({ ...item, pose: organize(item.pose, names) }))
    .filter(({ details: d, pose }) =>
    (filter === "all" ? d.state !== "trash" : filter === "edited" ? d.version && d.state !== "trash" : d.state === filter) &&
    (!category || (category === "unassigned" ? !pose.paths.length : pose.paths.some(p => p.category === category))) &&
    (!query.trim() || matchesSearch(pose, query) || pose.id.includes(query.toLowerCase()))
  );
  const source = poses.find(p => p.id === selected?.id);

  const creating = selected?.id === "new";
  const current = selected && !creating ? applyEdit(source, selected) : undefined;
  const shownPhoto = image ? ready?.url : useOriginal ? source?.image : current?.image;
  const guide = image ? ready?.guide : useOriginal ? source?.guide : current?.guide;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const data = new FormData(event.currentTarget);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    if (action === "delete") {
      setBusy(true);
      try {
        const result = await deletePose(selected.id, selected.title, selected.version);
        if (!result) return;
        if (result.pending) onPending();
        setRows(previous => {
          const rest = (previous ?? []).filter(row => row.id !== selected.id);
          return source ? [...rest, { ...selected, state: "deleted" as const }] : rest;
        });
        dialog.current?.close();
        setMessage("Removed " + selected.title);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Delete failed.");
      } finally { setBusy(false); }
      return;
    }
    if (action === "reset") {
      if (!confirm("Discard all edits and publish the original photo and details?")) return;
      data.set("reset", "yes");
    }
    if (action === "trash") {
      if (!confirm("Remove this pose from the library? You can restore it from Trash.")) return;
      data.set("state", "trash");
    }
    data.set("version", selected.version);
    data.set("id", selected.id);
    setBusy(true);
    setError("");
    try {
      if (image && action !== "reset") {
        if (!ready) throw new Error("Wait for the cutout and outline.");
        const { ratio, box, cutout, outline } = ready.guide;
        data.set("photo", ready.photo, "pose.webp");
        data.set("guide", JSON.stringify({ ratio, box }));
        for (const [key, url] of [["cutout", cutout], ["outline", outline]] as const) {
          if (!url) throw new Error("Missing guide.");
          data.set(key, await (await fetch(url)).blob(), key + ".webp");
        }
      } else if (useOriginal) data.set("originalPhoto", "yes");
      const { edit, warning } = await api<Result>("admin/builtins", "POST", data);
      setRows(current => [...(edit ? [edit] : []), ...(current ?? []).filter(r => r.id !== selected.id)]);
      if (creating) { setCategory(""); setFilter("all"); setQuery(""); }
      dialog.current?.close();
      setMessage(warning || (edit ? "Saved " + edit.title + " (" + edit.state + ")." : "Original pose restored."));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save changes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="builtins">
      <button className="add-guided" disabled={!rows} onClick={() => {
        chooseImage();
        setSelected({ id: "new", version: "", title: "", tip: "", description: "",
          tags: [], paths: [], photo_id: null, featured: false, state: "live" });
      }}>+ Add pose with camera guide</button>
      <div className="builtin-tools">
        <input type="search" aria-label="Find built-in poses" placeholder="Search poses, places or styles"
          value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>
          <option value="unassigned">Uncategorized</option>
          {groups.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Visibility" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All except trash</option>
          <option value="live">Live</option>
          <option value="edited">Edited</option>
          <option value="hidden">Hidden</option>
          <option value="trash">Trash</option>
        </select>
      </div>
      <p role="status">{message || (rows ? "Select a photo to edit it." : "Loading changes...")}</p>
      <p>{items.length} of {poses.length + additions.length - (rows?.filter(r => r.state === "deleted").length ?? 0)} built-in poses</p>
      <div className="builtin-grid">
        {items.map(({ details, pose }) => (
          <button key={pose.id} disabled={!rows} onClick={() => {
            chooseImage(); setSelected(details);
          }}>
            <img loading="lazy" src={pose.thumb} alt="" />
            <strong>{pose.title}</strong>
            <small>{details.state}{details.featured ? " / featured" : ""}{details.version ? " / edited" : ""}</small>
          </button>
        ))}
      </div>
      <dialog ref={dialog} aria-labelledby="edit-heading" onCancel={e => { if (busy) e.preventDefault(); }}
        onClose={() => { setSelected(undefined); chooseImage(); }}>
        {selected && (
          <form onSubmit={save}>
            <fieldset disabled={busy}>
              <h2 id="edit-heading">{creating ? "Add a guided pose" : "Edit built-in pose"}</h2>
              {creating && <p>Choose a photo you can publish. Check the cutout and outline before saving.</p>}
              <label>{creating ? "Pose photo" : "Replace photo"}
                <input type="file" ref={file} required={creating} accept="image/jpeg,image/png,image/webp"
                  onChange={e => chooseImage(e.target.files?.[0])} />
              </label>
              {image && !ready && <p role="status">{processingError || "Preparing cutout and outline..."}</p>}
              {shownPhoto && <div className="guide-preview">
                <figure><img src={shownPhoto} alt="Pose preview" /><figcaption>Photo</figcaption></figure>
                {guide?.cutout && <figure><img src={guide.cutout} alt="Cutout" /><figcaption>Cutout</figcaption></figure>}
                {guide?.outline && <figure><img src={guide.outline} alt="Outline" /><figcaption>Outline</figcaption></figure>}
              </div>}
              {image && !creating && <button type="button" onClick={() => {
                if (file.current) file.current.value = "";
                chooseImage();
              }}>Cancel replacement</button>}
              {source && selected.photo_id && <button type="button" onClick={() => {
                if (file.current) file.current.value = "";
                chooseImage(); setUseOriginal(true);
              }}>Use original photo</button>}
              <label>Title<input name="title" required maxLength={100} defaultValue={selected.title} /></label>
              <label>Camera tip<textarea name="tip" required maxLength={400} defaultValue={selected.tip} /></label>
              <label>Search description<textarea name="description" maxLength={500} defaultValue={selected.description} /></label>
              <AudienceField value={selected.audience} />
              <details open={creating || undefined}>
                <summary>Collections and styles (choose at least one)</summary>
                {groups.map(c => <section key={c.id}>
                  <strong>{c.name}</strong>
                  <div>{c.children.map(s => {
                    const path = c.id + "/" + s.id;
                    return <label key={path}><input type="checkbox" name="paths" value={path}
                      defaultChecked={selected.paths.some(p => p === path)} /> {s.name}</label>;
                  })}</div>
                </section>)}
              </details>
              <div>{poseTags.map(tag => <label key={tag}><input type="checkbox" name="tags" value={tag}
                defaultChecked={selected.tags.includes(tag)} /> {tag}</label>)}</div>
              <label><input type="checkbox" name="featured" defaultChecked={selected.featured} /> Show first</label>
              <label>Visibility
                <select name="state" defaultValue={selected.state === "trash" ? "hidden" : selected.state}>
                  <option value="live">Live</option><option value="hidden">Hidden</option>
                </select>
              </label>
              <footer>
                {error && <p role="alert">{error}</p>}
                <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
                <button type="submit" value="save" disabled={!!image && !ready}>{busy ? "Saving..." : creating ? "Save pose" : selected.state === "trash" ? "Restore" : "Save changes"}</button>
              </footer>
              {source && selected.version && <button type="submit" value="reset" formNoValidate>Reset and publish original</button>}
              {!creating && selected.state !== "trash" && <button type="submit" value="trash">Move to trash</button>}
              {!creating && <button className="danger" type="submit" value="delete" formNoValidate>Delete permanently</button>}
            </fieldset>
          </form>
        )}
      </dialog>
    </section>
  );
}
