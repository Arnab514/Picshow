import { makePose, type PosePathKey, type PoseTag } from "./poses";

export type Upload = {
  id: string;
  title: string;
  description: string;
  tip: string;
  path: PosePathKey;
  tags: PoseTag[];
  published: boolean;
  featured: boolean;
};

export function toPose(row: Upload) {
  const image = "/api/images/" + row.id;
  return makePose({
    id: "upload-" + row.id,
    title: row.title,
    description: [row.description, row.tip].join(" "),
    tip: row.tip,
    paths: [row.path],
    tags: row.tags,
    photo: "",
  }, image);
}
