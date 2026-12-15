"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { audiences, labels, type Audience, type Directory, type Group, type Label } from "@/lib/categories";

export function AudienceField({ value }: { value?: Audience }) {
  return <label>Pose for
    <select name="audience" defaultValue={value ?? "Auto"}>
      {audiences.map(option => <option key={option} value={option}>
        {option === "Auto" ? "Auto (Solo / Men or Women)" : option}
      </option>)}
    </select>
  </label>;
}

export function PathField({ groups, value }: { groups: Group[]; value?: string }) {
  const options = labels(groups);
  return <label>Category and subcategory
    <select name="path" defaultValue={value && options.has(value) ? value : ""} required={!value}>
      <option value="">{value ? "Uncategorized" : "Choose a subcategory"}</option>
      {[...options].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>;
}

export function Categories({ directory, onChange }: { directory: Directory; onChange: (d: Directory) => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<string | undefined>(directory.groups[0]?.id);
  const group = directory.groups.find(c => c.id === selected) ?? directory.groups[0];

  async function change(parent: string | null, action: string, item?: Label, name?: string) {
    if (action === "delete" && !confirm("Delete " + item?.name +
      (parent ? "" : " and its subcategories") + "? Poses stay in All poses. This cannot be undone.")) return;
    setBusy(true);
    try {
      const next = await api<Directory>("categories", "POST", {
        version: directory.version, parent, action, id: item?.id, name,
      });
      onChange(next);
      if (action === "add" && !parent) setSelected(next.groups.at(-1)?.id);
      setMessage("Categories saved.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not save categories.");
    } finally {
      setBusy(false);
    }
  }

  function controls(parent: string | null, list: Label[], item?: Label) {
    const index = item ? list.indexOf(item) : -1;
    return <form className="category-edit" key={(item?.id ?? "add") + directory.version}
      onSubmit={event => {
        event.preventDefault();
        void change(parent, item ? "rename" : "add", item, String(new FormData(event.currentTarget).get("name")));
      }}>
      <input name="name" required maxLength={48} aria-label={item?.name ?? "New name"}
        defaultValue={item?.name} placeholder={parent ? "New subcategory" : "New category"} />
      <button>{item ? "Rename" : "Add"}</button>
      {item && <>
        <button type="button" aria-label={"Move " + item.name + " up"} disabled={index === 0}
          onClick={() => change(parent, "up", item)}>Up</button>
        <button type="button" aria-label={"Move " + item.name + " down"} disabled={index === list.length - 1}
          onClick={() => change(parent, "down", item)}>Down</button>
        <button className="danger" type="button" onClick={() => change(parent, "delete", item)}>Delete</button>
      </>}
    </form>;
  }

  return <fieldset className="category-manager" disabled={busy}>
    <h2>Categories</h2>
    <p>New categories start with General. Only categories with matching live poses appear on the homepage.</p>
    {controls(null, directory.groups)}
    <p role="status">{busy ? "Saving..." : message}</p>
    {group && <>
      <label>Manage category
        <select value={group.id} onChange={event => setSelected(event.target.value)}>
          {directory.groups.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {controls(null, directory.groups, group)}
      <h2>Subcategories</h2>
      {controls(group.id, group.children)}
      {group.children.map(child => controls(group.id, group.children, child))}
    </>}
  </fieldset>;
}

export async function deletePose(id: string, title: string, version?: string) {
  const bundled = version !== undefined && !id.startsWith("library-");
  const detail = bundled
    ? "This removes it from Picshow and deletes replacement files. The original source stays unchanged."
    : "This deletes the photo and any guide files.";
  if (!confirm("Permanently delete " + title + "? " + detail + " This cannot be undone.")) return;
  return api<{ pending: boolean }>("admin/delete-pose", "DELETE", { id, version, confirm: "delete" });
}
