import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import type { PoseGuide } from "@/lib/pose-guide";

// Keep in step with the @mediapipe/tasks-vision version in package.json.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL_URL = "/models/selfie_segmenter.tflite";
const MAX_SIDE = 1100;
/** The model works at this size, so a larger mask holds no extra detail. */
const MASK_SIDE = 256;

let segmenterPromise: Promise<ImageSegmenter> | null = null;

function getSegmenter() {
  segmenterPromise ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import(
      "@mediapipe/tasks-vision"
    );
    const files = await FilesetResolver.forVisionTasks(WASM_URL);
    return ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
      runningMode: "IMAGE",
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
  })().catch((error: unknown) => {
    segmenterPromise = null;
    throw error;
  });
  return segmenterPromise;
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable.");
  return { canvas, context };
}

async function loadImage(url: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  return image;
}

type Rect = { x: number; y: number; w: number; h: number };

/** Finds touching groups of pixels, each listed by index. */
function findGroups(cells: Uint8Array, value: number, width: number) {
  const seen = new Uint8Array(cells.length);
  const groups: { pixels: number[]; touchesEdge: boolean }[] = [];
  for (let start = 0; start < cells.length; start += 1) {
    if (seen[start] || cells[start] !== value) continue;
    const pixels = [start];
    let touchesEdge = false;
    seen[start] = 1;
    const visit = (index: number) => {
      if (seen[index] || cells[index] !== value) return;
      seen[index] = 1;
      pixels.push(index);
    };
    for (let next = 0; next < pixels.length; next += 1) {
      const index = pixels[next];
      const x = index % width;
      if (x > 0) visit(index - 1);
      else touchesEdge = true;
      if (x < width - 1) visit(index + 1);
      else touchesEdge = true;
      if (index >= width) visit(index - width);
      else touchesEdge = true;
      if (index < cells.length - width) visit(index + width);
      else touchesEdge = true;
    }
    groups.push({ pixels, touchesEdge });
  }
  return groups;
}

/** Solid silhouette without the specks and pinholes the model leaves behind. */
function findSilhouette(alpha: Uint8ClampedArray, width: number, height: number) {
  const cells = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0, count = 0;
      for (let ny = Math.max(0, y - 2); ny <= Math.min(height - 1, y + 2); ny += 1) {
        for (let nx = Math.max(0, x - 2); nx <= Math.min(width - 1, x + 2); nx += 1) {
          sum += alpha[(ny * width + nx) * 4 + 3];
          count += 1;
        }
      }
      cells[y * width + x] = sum / count >= 128 ? 1 : 0;
    }
  }

  const people = findGroups(cells, 1, width);
  const largest = Math.max(0, ...people.map(({ pixels }) => pixels.length));
  for (const { pixels } of people) {
    if (pixels.length < largest * 0.06) for (const index of pixels) cells[index] = 0;
  }
  for (const { pixels, touchesEdge } of findGroups(cells, 0, width)) {
    if (!touchesEdge && pixels.length < largest * 0.03) {
      for (const index of pixels) cells[index] = 1;
    }
  }
  return cells;
}

function sharpenEdge(value: number, from: number, range: number) {
  const t = Math.min(1, Math.max(0, (value / 255 - from) / range));
  return t * t * (3 - 2 * t) * 255;
}

/** Enlarges a small mask onto the whole photo, keeping its edge smooth. */
function enlargeMask(
  small: HTMLCanvasElement, source: HTMLCanvasElement, region: Rect, from: number, range: number,
) {
  const { canvas, context } = createCanvas(source.width, source.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(small, region.x, region.y, region.w, region.h);
  const data = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 3; index < data.data.length; index += 4) {
    data.data[index] = sharpenEdge(data.data[index], from, range);
  }
  context.putImageData(data, 0, 0);
  return { canvas, data };
}

/** Runs the model on one region of the photo: a soft mask and a solid silhouette. */
function segmentRegion(
  segmenter: ImageSegmenter,
  source: HTMLCanvasElement,
  region: Rect,
) {
  const crop = createCanvas(region.w, region.h);
  crop.context.drawImage(
    source, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h,
  );
  const result = segmenter.segment(crop.canvas);
  const mask = result.confidenceMasks?.at(-1);
  if (!mask) {
    result.close();
    throw new Error("No mask was produced.");
  }

  const raw = createCanvas(mask.width, mask.height);
  const rawPixels = raw.context.createImageData(mask.width, mask.height);
  mask.getAsFloat32Array().forEach((confidence, index) => {
    rawPixels.data[index * 4 + 3] = confidence * 255;
  });
  raw.context.putImageData(rawPixels, 0, 0);
  result.close();

  const shrink = Math.min(1, MASK_SIDE / Math.max(raw.canvas.width, raw.canvas.height));
  const small = createCanvas(raw.canvas.width * shrink, raw.canvas.height * shrink);
  const { width, height } = small.canvas;
  small.context.imageSmoothingQuality = "high";
  small.context.drawImage(raw.canvas, 0, 0, width, height);

  const soft = small.context.getImageData(0, 0, width, height);
  const solid = small.context.createImageData(width, height);
  const cells = findSilhouette(soft.data, width, height);
  cells.forEach((inside, index) => {
    const alpha = index * 4 + 3;
    solid.data[alpha] = inside * 255;
    // Inside the silhouette stay mostly opaque; outside keep only its soft edge.
    const x = index % width;
    const nearEdge =
      inside || cells[index - width] || cells[index + width] ||
      (x > 0 && cells[index - 1]) || (x < width - 1 && cells[index + 1]);
    if (inside) soft.data[alpha] = Math.max(soft.data[alpha], 170);
    else if (!nearEdge) soft.data[alpha] = 0;
  });

  small.context.putImageData(soft, 0, 0);
  const person = enlargeMask(small.canvas, source, region, 0.35, 0.3);
  small.context.putImageData(solid, 0, 0);
  const silhouette = enlargeMask(small.canvas, source, region, 0.35, 0.3);
  return { ...person, silhouette: silhouette.canvas };
}

function findBounds(data: ImageData): Rect | null {
  let left = data.width, top = data.height, right = -1, bottom = -1, count = 0;
  for (let y = 0; y < data.height; y += 2) {
    for (let x = 0; x < data.width; x += 2) {
      if (data.data[(y * data.width + x) * 4 + 3] < 128) continue;
      count += 1;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  // Fewer sampled pixels than this is noise, not a person.
  if (count < (data.width * data.height) / 4 / 400) return null;
  return { x: left, y: top, w: right - left + 2, h: bottom - top + 2 };
}

function growRect(rect: Rect, amount: number, width: number, height: number): Rect {
  const padding = Math.round(Math.max(rect.w, rect.h) * amount);
  const x = Math.max(0, rect.x - padding);
  const y = Math.max(0, rect.y - padding);
  return {
    x,
    y,
    w: Math.min(width, rect.x + rect.w + padding) - x,
    h: Math.min(height, rect.y + rect.h + padding) - y,
  };
}

function drawOutline(silhouette: HTMLCanvasElement, box: Rect) {
  const { canvas, context } = createCanvas(box.w, box.h);
  const thickness = Math.max(2, Math.max(box.w, box.h) / 190);
  for (let step = 0; step < 20; step += 1) {
    const angle = (step / 20) * Math.PI * 2;
    context.drawImage(
      silhouette,
      -box.x + Math.cos(angle) * thickness,
      -box.y + Math.sin(angle) * thickness,
    );
  }
  context.globalCompositeOperation = "source-in";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = "destination-out";
  context.drawImage(silhouette, -box.x, -box.y);
  return canvas.toDataURL("image/webp", 0.95);
}

/**
 * Separates the person from any photo, entirely on the user's device.
 * Returns a guide without `cutout` when nobody could be found.
 */
export async function createGuide(url: string): Promise<PoseGuide> {
  const image = await loadImage(url);
  const ratio = image.naturalWidth / image.naturalHeight;
  const wholePhoto: PoseGuide = { ratio, box: { x: 0, y: 0, w: 1, h: 1 } };

  const scale = Math.min(
    1,
    MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const source = createCanvas(image.naturalWidth * scale, image.naturalHeight * scale);
  const { width, height } = source.canvas;
  source.context.drawImage(image, 0, 0, width, height);

  try {
    const segmenter = await getSegmenter();
    let mask = segmentRegion(segmenter, source.canvas, { x: 0, y: 0, w: width, h: height });
    let bounds = findBounds(mask.data);
    if (!bounds) return wholePhoto;

    // A second, closer look keeps detail when the person is small in the photo.
    if (bounds.w * bounds.h < width * height * 0.55) {
      const closer = segmentRegion(
        segmenter, source.canvas, growRect(bounds, 0.18, width, height),
      );
      const closerBounds = findBounds(closer.data);
      if (closerBounds) {
        mask = closer;
        bounds = closerBounds;
      }
    }

    const box = growRect(bounds, 0.015, width, height);
    const cutout = createCanvas(box.w, box.h);
    cutout.context.drawImage(source.canvas, -box.x, -box.y);
    cutout.context.globalCompositeOperation = "destination-in";
    cutout.context.drawImage(mask.canvas, -box.x, -box.y);

    return {
      ratio,
      box: { x: box.x / width, y: box.y / height, w: box.w / width, h: box.h / height },
      cutout: cutout.canvas.toDataURL("image/webp", 0.85),
      outline: drawOutline(mask.silhouette, box),
    };
  } catch (error) {
    console.warn("Could not separate the person from this photo:", error);
    return wholePhoto;
  }
}
