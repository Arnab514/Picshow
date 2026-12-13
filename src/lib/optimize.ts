export async function optimize(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 ** 2)
    throw new Error("Choose a JPG, PNG or WebP up to 15 MB.");
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
    if (blob?.type === "image/webp") resolve(blob);
    else reject(new Error("This browser could not convert the image to WebP."));
  }, "image/webp", 0.85));
}

