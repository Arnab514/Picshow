import { categories, searchIndex, type Pose } from "./poses";

export type Label = { id: string; name: string };
export type Group = Label & { children: Label[] };
export type Directory = { groups: Group[]; version: number };
export const defaults: Group[] = categories.map(c => ({
  id: c.name, name: c.name, children: c.subcategories.map(name => ({ id: name, name })),
})).sort((a, b) => {
  const order: string[] = ["Solo", "Couples", "Travel", "India", "Groups", "Lifestyle", "Rides", "Occasions", "Urban"];
  return order.indexOf(a.id) - order.indexOf(b.id);
});

export function labels(groups: Group[]) {
  return new Map(groups.flatMap(c => c.children.map(s =>
    [c.id + "/" + s.id, c.name + " / " + s.name] as const)));
}

export const audiences = ["Auto", "Male", "Female", "Both", "Unspecified"] as const;
export type Audience = typeof audiences[number];

export function audienceOf(pose: Pose) {
  if (pose.audience && pose.audience !== "Auto") return pose.audience;
  const solo = pose.paths.filter(p => p.category === "Solo");
  const men = solo.some(p => p.subcategory === "Men");
  const women = solo.some(p => p.subcategory === "Women");
  return men && women ? "Both" : men ? "Male" : women ? "Female" : "Unspecified";
}

// Assignments use stable IDs. Renaming or removing a label never rewrites a pose.
export function organize(pose: Pose, names: Map<string, string>): Pose {
  const audience = audienceOf(pose);
  const paths = pose.paths.filter(p => names.has(p.category + "/" + p.subcategory));
  const text = paths.flatMap(p => names.get(p.category + "/" + p.subcategory)!.split(" / "));
  const gender = audience === "Both" ? "male female" : audience === "Unspecified" ? "" : audience;
  return { ...pose, paths, audience, searchText: searchIndex(pose, [...text, gender]) };
}
