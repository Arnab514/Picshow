"use client";
/* eslint-disable @next/next/no-img-element -- local previews and remote photos */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { applyEdit, original, type Edit } from "@/lib/builtins";
import { optimize } from "@/lib/optimize";
import { categories, matchesSearch, poses, poseTags } from "@/lib/poses";

type Result = { edit: Edit | null; warning: string };

export function Builtins() {
  const [rows, setRows] = useState<Edit[]>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<Edit>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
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
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const edits = new Map(rows?.map(row => [row.id, row]));
  const items = poses.map(source => {
    const row = edits.get(source.id);
    return { details: row ?? original(source), pose: row ? applyEdit(source, row) : source };
  }).filter(({ details: d, pose }) =>
    (filter === "all" ? d.state !== "trash" : filter === "edited" ? d.version && d.state !== "trash" : d.state === filter) &&
    (!category || pose.paths.some(p => p.category === category)) &&
    (!query.trim() || matchesSearch(pose, query) || pose.id.includes(query.toLowerCase()))
  );
  const source = poses.find(p => p.id === selected?.id);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const data = new FormData(event.currentTarget);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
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
      const image = file.current?.files?.[0];
      if (image && action !== "reset") data.set("photo", await optimize(image), "pose.webp");
      else if (useOriginal) data.set("originalPhoto", "yes");
      const { edit, warning } = await api<Result>("admin/builtins", "POST", data);
      setRows(current => [...(current ?? []).filter(r => r.id !== selected.id), ...(edit ? [edit] : [])]);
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
      <div className="builtin-tools">
        <input type="search" aria-label="Find built-in poses" placeholder="Search poses, places or styles"
          value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c.name}>{c.name}</option>)}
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
      <p>{items.length} of {poses.length} built-in poses</p>
      <div className="builtin-grid">
        {items.map(({ details, pose }) => (
          <button key={pose.id} disabled={!rows} onClick={() => {
            setError(""); setUseOriginal(false); setPreview(""); setSelected(details);
          }}>
            <img loading="lazy" src={pose.thumb} alt="" />
            <strong>{pose.title}</strong>
            <small>{details.state}{details.featured ? " / featured" : ""}{details.version ? " / edited" : ""}</small>
          </button>
        ))}
      </div>
      <dialog ref={dialog} aria-labelledby="edit-heading" onCancel={e => { if (busy) e.preventDefault(); }}
        onClose={() => { setSelected(undefined); setPreview(""); }}>
        {selected && source && (
          <form onSubmit={save}>
            <fieldset disabled={busy}>
              <h2 id="edit-heading">Edit built-in pose</h2>
              <img src={preview || (useOriginal ? source.image : applyEdit(source, selected).image)} alt="Pose preview" />
              <label>Replace photo
                <input type="file" ref={file} accept="image/jpeg,image/png,image/webp" onChange={e => {
                  const next = e.target.files?.[0];
                  setPreview(next ? URL.createObjectURL(next) : "");
                  setUseOriginal(false);
                }} />
              </label>
              {(preview || selected.photo_id) && <button type="button" onClick={() => {
                if (file.current) file.current.value = "";
                setPreview(""); setUseOriginal(true);
              }}>Use original photo</button>}
              <label>Title<input name="title" required maxLength={100} defaultValue={selected.title} /></label>
              <label>Camera tip<textarea name="tip" required maxLength={400} defaultValue={selected.tip} /></label>
              <label>Search description<textarea name="description" maxLength={500} defaultValue={selected.description} /></label>
              <details>
                <summary>Collections and styles</summary>
                {categories.map(c => <section key={c.name}>
                  <strong>{c.name}</strong>
                  <div>{c.subcategories.map(s => {
                    const path = c.name + "/" + s;
                    return <label key={path}><input type="checkbox" name="paths" value={path}
                      defaultChecked={selected.paths.some(p => p === path)} /> {s}</label>;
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
                <button type="submit" value="save">{busy ? "Saving..." : selected.state === "trash" ? "Restore" : "Save changes"}</button>
              </footer>
              {selected.version && <button type="submit" value="reset" formNoValidate>Reset and publish original</button>}
              {selected.state !== "trash" && <button type="submit" value="trash">Move to trash</button>}
            </fieldset>
          </form>
        )}
      </dialog>
    </section>
  );
}
