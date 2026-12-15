// Regenerate all install and browser sizes from the same mark used by the UI.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile("src/app/icon.svg", "utf8");
function png(size, fullBleed = false) {
  const art = fullBleed ? svg.replace(/ rx="[^"]+"/, "") : svg;
  return sharp(Buffer.from(art), { density: 384 }).resize(size, size).png().toBuffer();
}

await writeFile("src/app/apple-icon.png", await png(180, true));
await writeFile("public/icon-192.png", await png(192));
await writeFile("public/icon-512.png", await png(512));
await writeFile("public/icon-maskable.png", await png(512, true));

// ICO directory followed by PNG frames.
const sizes = [16, 32, 48, 64];
const frames = await Promise.all(sizes.map(size => png(size)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
frames.forEach((frame, index) => {
  const entry = 6 + index * 16;
  header[entry] = header[entry + 1] = sizes[index];
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(frame.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += frame.length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([header, ...frames]));
