import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const resolve = createRequire(import.meta.url).resolve;
const dir = "public/models/vision";
mkdirSync(dir, { recursive: true });
for (const name of ["vision_bundle.js", "vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  copyFileSync(resolve("@mediapipe/tasks-vision/" + name), dir + "/" + name);
}
