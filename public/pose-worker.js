/* global Vision */
importScripts("/models/vision/vision_bundle.js");

const fileset = Vision.FilesetResolver.forVisionTasks("/models/vision");
const model = fileset.then(files =>
  Vision.PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task" },
    runningMode: "IMAGE",
    numPoses: 2,
    minPoseDetectionConfidence: 0.4,
    minPosePresenceConfidence: 0.45,
  })
);

const faces = model.then(() => fileset).then(files => Vision.FaceDetector.createFromOptions(files, {
  baseOptions: { modelAssetPath: "/models/face-short.tflite" },
  minDetectionConfidence: 0.55,
}));
Promise.all([model, faces]).then(() => self.postMessage({ ready: true }), err => self.postMessage({ error: String(err) }));
self.onmessage = async ({ data: { frame, id } }) => {
  try {
    const result = (await model).detect(frame);
    const people = result.landmarks.map(points => points.map(({ x, y, visibility }) =>
      [Math.round(x * frame.width), Math.round(y * frame.height), Math.round(visibility * 100)]));
    const heads = (await faces).detect(frame).detections.slice(0, 2).map(d =>
      d.keypoints.map(({ x, y }) => [Math.round(x * frame.width), Math.round(y * frame.height), 100]));
    self.postMessage({ id, people, heads });
  } catch (err) {
    self.postMessage({ error: String(err) });
  } finally {
    frame.close();
  }
};
