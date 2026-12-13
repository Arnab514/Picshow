import { categories, makePose, poses, type Pose, type PosePathKey, type PoseTag } from "./poses";

export const pathOptions = categories.flatMap(c =>
  c.subcategories.map(s => c.name + "/" + s as PosePathKey));

export type Geometry = { ratio: number; box: { x: number; y: number; w: number; h: number } };

export type Details = {
  guide?: Geometry | null;
  id: string;
  title: string;
  tip: string;
  description: string;
  paths: PosePathKey[];
  tags: PoseTag[];
  featured: boolean;
  photo_id: string | null;
};
export type Edit = Details & {
  state: "live" | "hidden" | "trash";
  version: string;
};
export type PublicEdit = { id: string; edit: Details | null };

export function original(pose: Pose): Edit {
  return {
    id: pose.id, title: pose.title, tip: pose.tip, description: pose.description,
    paths: pose.paths.map(p => p.category + "/" + p.subcategory as PosePathKey),
    tags: pose.tags, featured: false, photo_id: null, state: "live", version: "",
  };
}

export function applyEdit(source: Pose | undefined, edit: Details): Pose {
  const photo = edit.photo_id ? "/api/images/" + edit.photo_id : undefined;
  const result = makePose({ ...edit, photo: "" }, photo ?? source?.image);
  if (photo) result.guide = edit.guide ? {
    ratio: edit.guide.ratio, box: edit.guide.box,
    cutout: photo + "-cutout", outline: photo + "-outline",
  } : undefined;
  else if (source) result.thumb = source.thumb;
  return result;
}

export function buildCatalog(rows: PublicEdit[], uploads: Pose[]) {
  const edits = new Map(rows.map(row => [row.id, row.edit]));
  const first: Pose[] = [];
  const rest: Pose[] = [];
  for (const { edit } of rows) {
    if (edit?.id.startsWith("library-") && edit.photo_id)
      (edit.featured ? first : rest).push(applyEdit(undefined, edit));
  }
  for (const pose of poses) {
    const edit = edits.get(pose.id);
    if (edit === null) continue;
    (edit?.featured ? first : rest).push(edit ? applyEdit(pose, edit) : pose);
  }
  return [...first, ...uploads, ...rest];
}
