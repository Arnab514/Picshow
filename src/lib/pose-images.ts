export const poseThumbnailWidths = [200, 280, 360, 480] as const;

export function poseThumbnailKey(id: string, width: number) {
  return `${id}-thumb-${width}.webp`;
}
