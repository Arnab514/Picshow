import "server-only";
import sharp from "sharp";
import { failure } from "./supabase";
import { poseThumbnailWidths } from "./pose-images";

export async function validatePhoto(photo: FormDataEntryValue | null) {
  if (!(photo instanceof File) || photo.type !== "image/webp") return failure("Expected WebP.");
  let bytes: Buffer;
  try {
    const image = sharp(await photo.arrayBuffer(), { limitInputPixels: 1440 ** 2 });
    const info = await image.metadata();
    if (info.format !== "webp" || info.width > 1440 || info.height > 1440 || (info.pages ?? 1) > 1)
      return failure("Invalid image dimensions or format.");
    bytes = await image.webp({ quality: 90 }).toBuffer();
  } catch {
    return failure("Cannot decode the image.");
  }

  return bytes;
}

export async function createPoseThumbnails(bytes: Buffer) {
  return Promise.all(poseThumbnailWidths.map(async width => ({
    suffix: `-thumb-${width}`,
    bytes: await sharp(bytes, { limitInputPixels: 1440 ** 2 })
      .resize({ width, height: Math.round(width * 1.21), fit: "cover", withoutEnlargement: true })
      .webp({ quality: 42, effort: 4 })
      .toBuffer(),
  })));
}
