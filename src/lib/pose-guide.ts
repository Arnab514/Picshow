/**
 * A guide describes how a reference photo is laid over the camera.
 * `box` is where the person (and their bike, car…) sits inside the photo,
 * as fractions of the photo's width and height.
 */
export type PoseGuide = {
  ratio: number;
  box: { x: number; y: number; w: number; h: number };
  /** Transparent image of just the subject, cropped to `box`. */
  cutout?: string;
  /** White contour of the subject, cropped to `box`. */
  outline?: string;
};

/** The minimum the camera needs, whether a pose is ours, from the web, or the user's. */
export type CameraPose = {
  id: string;
  title: string;
  tip: string;
  image: string;
  thumb: string;
  guide?: PoseGuide;
  credit?: { label: string; url: string };
};

export type GuideAdjustment = { x: number; y: number; scale: number };

export const DEFAULT_ADJUSTMENT: GuideAdjustment = { x: 0, y: 0, scale: 1 };

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Places the photo the way it was composed (covering the frame), then makes
 * sure the whole subject is visible and big enough to follow.
 */
export function placeGuide(
  guide: PoseGuide,
  stage: { width: number; height: number },
  adjustment: GuideAdjustment,
) {
  const { box, ratio } = guide;
  const coverHeight = Math.max(stage.height, stage.width / ratio);
  const fitHeight = Math.min(
    (stage.height * 0.94) / box.h,
    (stage.width * 0.92) / (box.w * ratio),
  );
  const readableHeight = (stage.height * 0.42) / box.h;
  const baseHeight = Math.min(Math.max(coverHeight, readableHeight), fitHeight);

  const height = baseHeight * adjustment.scale;
  const width = height * ratio;
  const baseWidth = baseHeight * ratio;

  // Subject rectangle at the base size, starting from a centred photo.
  const subjectWidth = box.w * baseWidth;
  const subjectHeight = box.h * baseHeight;
  const margin = stage.width * 0.03;
  const subjectLeft = clamp(
    (stage.width - baseWidth) / 2 + box.x * baseWidth,
    margin,
    stage.width - margin - subjectWidth,
  );
  // Cropped portraits must run off the bottom edge instead of floating.
  const bleedsOff = box.y + box.h > 0.985;
  const subjectTop = bleedsOff
    ? stage.height - subjectHeight
    : clamp(
        (stage.height - baseHeight) / 2 + box.y * baseHeight,
        stage.height * 0.03,
        stage.height * 0.97 - subjectHeight,
      );

  const centreX = subjectLeft + subjectWidth / 2 + adjustment.x * stage.width;
  const centreY = subjectTop + subjectHeight / 2 + adjustment.y * stage.height;

  return {
    width,
    height,
    left: centreX - (box.x + box.w / 2) * width,
    top: centreY - (box.y + box.h / 2) * height,
  };
}
