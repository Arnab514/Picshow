"use client";
/* eslint-disable @next/next/no-img-element -- local previews and storage images */

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { AuthModal } from "@/components/auth-modal";
import { api, logout, useAccount } from "@/lib/api";
import { toPose, type Upload } from "@/lib/catalog";
import { AudienceField, PathField, Categories, deletePose } from "./management";
import { labels, type Directory } from "@/lib/categories";
import { poseTags } from "@/lib/poses";
import { optimize } from "@/lib/optimize";
import { Builtins } from "./builtins";
import "./admin.css";

export default function Admin() {
  const account = useAccount();
  const user = account?.user;
  const [error, setError] = useState("");
  const [login, setLogin] = useState(false);
  return (
    <>
    <main className="admin">
      <Link href="/">← Back to Picshow</Link>
      <h1>Manage the library</h1>
      {error && <p role="alert">{error}</p>}
      {account?.configured === false ? (
        <p>Configure the server variables and library migrations in README.md to enable publishing.</p>
      ) : user === undefined ? <p>Checking access…</p> : !user ? (
        <button onClick={() => setLogin(true)}>Sign in as an admin</button>
      ) : (
        <>
          <p>{user.email} · <button onClick={() => logout().catch(() => setError("Could not sign out."))}>Sign out</button></p>
          {user.admin
            ? <Editor key={user.id} />
            : <p>This account does not have publishing access.</p>}
        </>
      )}
    </main>
    {login && <AuthModal signedIn={!!user} onClose={() => setLogin(false)} />}
    </>
  );
}

function Editor() {
  const [tab, setTab] = useState("Built-in poses");
  const [directory, setDirectory] = useState<Directory>();
  const [pending, setPending] = useState(false);
  const [cleanup, setCleanup] = useState("");
  const [rows, setRows] = useState<Upload[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    let active = true;
    api<Directory>("categories").then(result => {
      if (active) setDirectory(result);
    }).catch(reason => { if (active) setMessage(reason.message); });
    api<Upload[]>("admin/poses").then(data => {
      if (active) setRows(data);
    }).catch(() => setMessage("Cannot load uploads. Check the connection and library migration."));
    return () => { active = false; };
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save. Check your admin access and connection.");
    } finally {
      setBusy(false);
    }
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      const blob = await optimize(data.get("photo") as File);
      data.set("photo", blob, "pose.webp");
      const row = await api<Upload>("admin/poses", "POST", data);
      setRows(previous => [row, ...previous]);
      form.reset();
      setPreview("");
      setMessage("Published to " + (names.get(row.path) ?? "Uncategorized"));
    });
  }

  function update(row: Upload, changes: Partial<Upload>) {
    void run(async () => {
      const updated = await api<Upload>("admin/poses/" + row.id, "PATCH", changes);
      setRows(previous => previous.map(item => item.id === row.id ? updated : item));
      setMessage("Saved changes to " + updated.title);
    });
  }

  if (!directory) return <p role="status">{message || "Loading categories..."}</p>;
  const names = labels(directory.groups);
  return (
    <>
      <nav className="admin-tabs" aria-label="Library source">
        {["Built-in poses", "Uploads", "Categories"].map(name =>
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
      </nav>
      {pending && <p role="alert">Pose removed. File cleanup is pending. Retry below.</p>}
      {tab === "Categories" && <Categories directory={directory} onChange={setDirectory} />}
      {tab === "Built-in poses" && <Builtins groups={directory.groups} onPending={() => setPending(true)} />}
      <div hidden={tab !== "Uploads"}>
      <form onSubmit={publish}>
        <fieldset disabled={busy}>
          <h2>New pose</h2>
          <p>Only publish photos you have permission to share publicly.</p>
          <input aria-label="Pose photo" type="file" name="photo" accept="image/png,image/jpeg,image/webp" required
            onChange={event => {
              const file = event.target.files?.[0];
              setPreview(file ? URL.createObjectURL(file) : "");
            }} />
          {preview && <img alt="Selected pose" src={preview} />}
          <label>Title<input name="title" required maxLength={80} /></label>
          <label>Camera tip<textarea name="tip" required maxLength={300} /></label>
          <label>Search description
            <textarea name="description" maxLength={500} placeholder="e.g. passport, formal suit, white background" />
          </label>
          <PathField groups={directory.groups} key={directory.version} />
          <AudienceField />
          <div>{poseTags.map(tag => (
            <label key={tag}><input type="checkbox" name="tags" value={tag} /> {tag}</label>
          ))}</div>
          <label><input type="checkbox" name="featured" /> Show first in results</label>
          <button>Publish pose</button>
        </fieldset>
      </form>
      <p role="status">{busy ? "Saving…" : message}</p>
      <h2>Uploaded poses ({rows.length})</h2>
      <p>Hidden poses are only available to admins.</p>
      {rows.map(row => (
        <article key={row.id}>
          <img loading="lazy" src={toPose(row).thumb} alt="" />
          <div><strong>{row.title}</strong><p>{(names.get(row.path) ?? "Uncategorized")} · {row.published ? "Live" : "Hidden"}</p></div>
          <button disabled={busy} onClick={() => update(row, { featured: !row.featured })}>{row.featured ? "Unfeature" : "Feature"}</button>
          <button disabled={busy} onClick={() => update(row, { published: !row.published })}>{row.published ? "Hide" : "Publish"}</button>
          <button className="danger" disabled={busy} onClick={() => run(async () => {
            const deleted = await deletePose(row.id, row.title);
            if (!deleted) return;
            if (deleted.pending) setPending(true);
            setRows(current => current.filter(r => r.id !== row.id));
            setMessage("Removed " + row.title);
          })}>Delete permanently</button>
          <details className="upload-keywords">
            <summary>Edit category, audience and keywords</summary>
            <form onSubmit={event => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const path = String(data.get("path"));
              update(row, {
                description: String(data.get("description")).trim(),
                audience: data.get("audience") as Upload["audience"],
                ...(path ? { path } : {}),
              });
            }}>
              <PathField key={directory.version} groups={directory.groups} value={row.path} />
              <AudienceField value={row.audience} />
              <textarea aria-label="Search description" name="description" defaultValue={row.description} maxLength={500} />
              <button disabled={busy}>Save changes</button>
            </form>
          </details>
        </article>
      ))}
      </div>
      <p><button disabled={busy} onClick={() => run(async () => {
        const result = await api<{ pending: boolean }>("admin/delete-pose", "DELETE", { confirm: "delete", retry: true });
        setPending(result.pending);
        setCleanup(result.pending ? "File cleanup is pending." : "No files pending.");
      })}>Retry pending file cleanup</button> {cleanup}</p>
    </>
  );
}
