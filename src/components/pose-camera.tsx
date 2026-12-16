"use client";
/* eslint-disable @next/next/no-img-element -- guides are data URLs or remote references */

import { MatchBadge, PoseIdeas, usePoseAI } from "./pose-coach";
import type { Pose } from "@/lib/poses";
import { track } from "@/lib/activity";
import "./pose-camera.css";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";
import {
  Sparkles,
  ArrowLeft,
  Camera,
  Check,
  Crop,
  Download,
  Eye,
  EyeOff,
  Flashlight,
  FlashlightOff,
  FlipHorizontal2,
  Heart,
  Share2,
  Images,
  Layers,
  Lightbulb,
  Move,
  RotateCcw,
  Smartphone,
  SwitchCamera,
  Timer,
} from "lucide-react";
import { createGuide } from "@/lib/pose-cutout";
import {
  DEFAULT_ADJUSTMENT,
  placeGuide,
  type CameraPose,
  type GuideAdjustment,
  type PoseGuide,
} from "@/lib/pose-guide";

type ZoomRange = { min: number; max: number };
type ExtendedCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
  zoom?: ZoomRange & { step: number };
};
type ExtendedConstraintSet = MediaTrackConstraintSet & {
  torch?: boolean;
  zoom?: number;
};
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
};

type GuideStyle = "outline" | "ghost" | "photo";
type Tool = "coach" | "guide" | "fit" | "frame" | "poses";
type FrameRatio = "3:4" | "9:16" | "1:1";
type Shot = "portrait" | "landscape";

type Settings = {
  style: GuideStyle;
  opacity: Record<GuideStyle, number>;
  facing: "user" | "environment";
  ratio: FrameRatio;
  grid: boolean;
  timer: 0 | 3 | 10;
  /** Off by default while suggestions are being improved. */
  aiMatch: boolean;
};

const SETTINGS_KEY = "picshow-camera";
const DEFAULT_SETTINGS: Settings = {
  style: "ghost",
  opacity: { outline: 95, ghost: 45, photo: 35 },
  facing: "environment",
  ratio: "3:4",
  grid: true,
  timer: 0,
  aiMatch: false,
};
const DIGITAL_ZOOM: ZoomRange = { min: 1, max: 4 };
const ZOOM_PRESETS = [0.5, 1, 2, 3];
const RATIOS: Record<FrameRatio, number> = {
  "3:4": 3 / 4,
  "9:16": 9 / 16,
  "1:1": 1,
};
const STYLES: { id: GuideStyle; label: string }[] = [
  { id: "outline", label: "Outline" },
  { id: "ghost", label: "Person" },
  { id: "photo", label: "Full photo" },
];
const TOOLS: { id: Tool; label: string; icon: typeof Layers }[] = [
  { id: "coach", label: "AI Match", icon: Sparkles },
  { id: "guide", label: "Guide", icon: Layers },
  { id: "fit", label: "Pose size", icon: Move },
  { id: "frame", label: "Frame", icon: Crop },
  { id: "poses", label: "Poses", icon: Images },
];
const MIN_SCALE = 0.4;
const MAX_SCALE = 3;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function formatZoom(value: number) {
  return value.toFixed(1).replace(/\.0$/, "").replace(/^0/, "");
}

function loadSettings(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem("posely-camera") ?? "{}");
    // "ai" was briefly on by default. Start everyone from off again.
    delete stored?.ai;
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      opacity: { ...DEFAULT_SETTINGS.opacity, ...stored?.opacity },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function releaseOrientation() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    // Nothing was locked.
  }
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => {});
  }
}

const LANDSCAPE_QUERY = "(orientation: landscape)";

function subscribeToOrientation(listener: () => void) {
  const query = window.matchMedia(LANDSCAPE_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function useLandscapeViewport() {
  return useSyncExternalStore(
    subscribeToOrientation,
    () => window.matchMedia(LANDSCAPE_QUERY).matches,
    () => false,
  );
}

/** Library poses ship with a ready guide; anything else is cut out on the device. */
function useGuide(pose: CameraPose) {
  const [made, setMade] = useState<{
    id: string;
    guide: PoseGuide | null;
  } | null>(null);

  useEffect(() => {
    if (pose.guide) return;
    let active = true;
    createGuide(pose.image)
      .then((guide) => {
        if (active) setMade({ id: pose.id, guide });
      })
      .catch((error: unknown) => {
        console.warn("Could not load this reference photo:", error);
        if (active) setMade({ id: pose.id, guide: null });
      });
    return () => {
      active = false;
    };
  }, [pose]);

  if (pose.guide) return { guide: pose.guide, status: "ready" as const };
  if (made?.id !== pose.id) return { guide: null, status: "working" as const };
  return {
    guide: made.guide,
    status: made.guide ? ("ready" as const) : ("failed" as const),
  };
}

type PoseCameraProps = {
  catalog: Pose[];
  saved: boolean;
  onFavorite: () => void;
  pose: CameraPose;
  /** Poses the user can switch to without leaving the camera. */
  morePoses: CameraPose[];
  onPoseChange: (pose: CameraPose) => void;
  onClose: () => void;
};

export function PoseCamera({
  catalog, saved, onFavorite,
  pose,
  morePoses,
  onPoseChange,
  onClose,
}: PoseCameraProps) {
  const screenRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{
    distance: number;
    x: number;
    y: number;
    zoom: number;
    adjustment: GuideAdjustment;
  } | null>(null);
  const pendingZoomRef = useRef<{ value: number | null; busy: boolean }>({
    value: null,
    busy: false,
  });

  const [settings, setSettings] = useState(loadSettings);
  const [cameraError, setCameraError] = useState("");
  const [notice, setNotice] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [actualFacing, setActualFacing] = useState(settings.facing);
  const [attempt, setAttempt] = useState(0);
  const [zoomRange, setZoomRange] = useState(DIGITAL_ZOOM);
  const [zoom, setZoom] = useState(1);
  const [nativeZoom, setNativeZoom] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [tool, setTool] = useState<Tool | null>("guide");
  const [guideHidden, setGuideHidden] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [placement, setPlacement] = useState({
    poseId: pose.id,
    adjustment: DEFAULT_ADJUSTMENT,
  });
  const [shot, setShot] = useState<Shot | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [showTip, setShowTip] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [photo, setPhoto] = useState("");
  const [saveError, setSaveError] = useState("");

  const [original, setOriginal] = useState(pose);
  const { guide, status: guideStatus } = useGuide(pose);
  const landscapeViewport = useLandscapeViewport();
  const landscapeShot = shot ? shot === "landscape" : landscapeViewport;
  // The phone is held sideways but its screen stays upright (rotation lock).
  // Keep the controls where they are and turn the guide instead.
  const turned = landscapeShot && !landscapeViewport;
  const mirrored = actualFacing === "user";
  const adjustment =
    placement.poseId === pose.id ? placement.adjustment : DEFAULT_ADJUSTMENT;

  const uprightFrame = !landscapeShot || turned;
  const ratio = uprightFrame
    ? RATIOS[settings.ratio]
    : 1 / RATIOS[settings.ratio];
  const frameWidth = Math.floor(Math.min(area.width, area.height * ratio));
  const frameHeight = Math.floor(frameWidth / ratio);
  const stage = turned
    ? { width: frameHeight, height: frameWidth }
    : { width: frameWidth, height: frameHeight };

  function updateSettings(change: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...change }));
  }

  function setAdjustment(next: GuideAdjustment) {
    setPlacement({
      poseId: pose.id,
      adjustment: {
        x: clamp(next.x, -1, 1),
        y: clamp(next.y, -1, 1),
        scale: clamp(next.scale, MIN_SCALE, MAX_SCALE),
      },
    });
  }

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Private browsing: the camera still works, it just won't remember.
    }
  }, [settings]);

  // Turning the phone always wins over an earlier button choice.
  useEffect(() => subscribeToOrientation(() => setShot(null)), []);

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );

  useEffect(() => {
    const previousFocus = document.activeElement;
    screenRef.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      releaseOrientation();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!showTip || !cameraReady) return;
    const timeout = setTimeout(() => setShowTip(false), 7000);
    return () => clearTimeout(timeout);
  }, [showTip, cameraReady, pose.id]);

  const measureArea = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setArea({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Your browser does not support camera access. Open Picshow in a recent mobile browser over HTTPS.",
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: settings.facing },
            width: { ideal: 2560 },
            height: { ideal: 1920 },
          },
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const capabilities = (track?.getCapabilities?.() ??
          {}) as ExtendedCapabilities;
        // Webcams report no facing mode; people expect those to act as a mirror.
        setActualFacing(
          track?.getSettings().facingMode === "environment"
            ? "environment"
            : "user",
        );

        const range = capabilities.zoom;
        if (range && range.max > range.min) {
          setNativeZoom(true);
          setZoomRange({ min: range.min, max: Math.min(range.max, 8) });
          setZoom(clamp(1, range.min, range.max));
        } else {
          setNativeZoom(false);
          setZoomRange(DIGITAL_ZOOM);
          setZoom(1);
        }
        setTorchAvailable(capabilities.torch === true);
        setTorchOn(false);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (active) setCameraReady(true);
      } catch (error) {
        if (!active) return;
        const name = error instanceof DOMException ? error.name : "";
        if (name === "AbortError") return;
        setCameraError(
          name === "NotAllowedError"
            ? "Camera access is off. Allow it in your browser settings, then try again."
            : name === "NotFoundError"
              ? "We couldn’t find a camera on this device."
              : "We couldn’t start your camera. Check that another app isn’t using it.",
        );
      }
    }

    void startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [settings.facing, attempt]);

  function restartCamera() {
    setCameraError("");
    setNotice("");
    setCameraReady(false);
    setAttempt((current) => current + 1);
  }

  // Phones may stop the camera while the app is in the background.
  const onVisible = useEffectEvent(() => {
    if (document.visibilityState !== "visible") {
      setCountdown(null);
      return;
    }
    if (streamRef.current?.getVideoTracks()[0]?.readyState === "ended") {
      restartCamera();
    }
  });
  useEffect(() => {
    const listener = () => onVisible();
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  }, []);

  function switchCamera() {
    setCountdown(null);
    setCameraError("");
    setNotice("");
    setCameraReady(false);
    updateSettings({
      facing: settings.facing === "user" ? "environment" : "user",
    });
  }

  async function applyNativeZoom() {
    const pending = pendingZoomRef.current;
    if (pending.busy) return;
    pending.busy = true;
    try {
      // Only the newest value matters while fingers are still moving.
      while (pending.value !== null) {
        const value = pending.value;
        pending.value = null;
        await streamRef.current?.getVideoTracks()[0]?.applyConstraints({
          advanced: [{ zoom: value } as ExtendedConstraintSet],
        });
      }
    } catch (error) {
      console.warn("Native camera zoom failed; using digital zoom:", error);
      setNativeZoom(false);
      setZoomRange(DIGITAL_ZOOM);
      setZoom((current) => clamp(current, DIGITAL_ZOOM.min, DIGITAL_ZOOM.max));
    }
    pending.busy = false;
  }

  function changeZoom(value: number) {
    const next = clamp(value, zoomRange.min, zoomRange.max);
    setZoom(next);
    if (!nativeZoom) return;
    pendingZoomRef.current.value = next;
    void applyNativeZoom();
  }

  async function toggleTorch() {
    try {
      await streamRef.current?.getVideoTracks()[0]?.applyConstraints({
        advanced: [{ torch: !torchOn } as ExtendedConstraintSet],
      });
      setTorchOn(!torchOn);
    } catch (error) {
      console.warn("Could not change the camera flashlight:", error);
      setTorchAvailable(false);
      setNotice("The flashlight isn’t available on this camera.");
    }
  }

  async function toggleLandscape() {
    if (landscapeShot) {
      setShot("portrait");
      releaseOrientation();
      return;
    }
    setShot("landscape");
    setShowTip(true);
    if (landscapeViewport) return;
    // Android can rotate the whole screen for us. iPhones can't, so the guide
    // stays turned until the phone itself is rotated.
    const orientation = screen.orientation as LockableOrientation | undefined;
    if (!orientation?.lock || !screenRef.current?.requestFullscreen) return;
    try {
      await screenRef.current.requestFullscreen();
      await orientation.lock("landscape");
    } catch {
      releaseOrientation();
    }
  }

  function readPointers() {
    const points = [...pointersRef.current.values()];
    const [first, second] = points;
    return {
      count: points.length,
      x: second ? (first.x + second.x) / 2 : (first?.x ?? 0),
      y: second ? (first.y + second.y) / 2 : (first?.y ?? 0),
      distance: second ? Math.hypot(first.x - second.x, first.y - second.y) : 0,
    };
  }

  function beginGesture() {
    const { count, x, y, distance } = readPointers();
    gestureRef.current = count ? { x, y, distance, zoom, adjustment } : null;
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as Element).closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    beginGesture();
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = gestureRef.current;
    if (!start || !pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const now = readPointers();
    const spread = start.distance > 0 ? now.distance / start.distance : 1;

    if (now.count > 1 && tool !== "fit") {
      changeZoom(start.zoom * spread);
      return;
    }
    if (guideHidden || !stage.width) return;
    const dx = now.x - start.x;
    const dy = now.y - start.y;
    // Ignore the tiny wobble of a tap.
    if (now.count === 1 && Math.hypot(dx, dy) < 6) return;
    const [moveX, moveY] = turned ? [dy, -dx] : [dx, dy];
    setAdjustment({
      x: start.adjustment.x + moveX / stage.width,
      y: start.adjustment.y + moveY / stage.height,
      scale: start.adjustment.scale * spread,
    });
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.delete(event.pointerId)) return;
    beginGesture();
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    const factor = Math.exp(-event.deltaY * 0.0015);
    if (tool === "fit") {
      setAdjustment({ ...adjustment, scale: adjustment.scale * factor });
    } else {
      changeZoom(zoom * factor);
    }
  }

  function handleFrameKeys(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-0.02, 0],
      ArrowRight: [0.02, 0],
      ArrowUp: [0, -0.02],
      ArrowDown: [0, 0.02],
    };
    const move = moves[event.key];
    if (!move || event.target !== event.currentTarget) return;
    event.preventDefault();
    setAdjustment({
      ...adjustment,
      x: adjustment.x + move[0],
      y: adjustment.y + move[1],
    });
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight || !frameWidth) return;

    const videoRatio = video.videoWidth / video.videoHeight;
    const digitalZoom = nativeZoom ? 1 : zoom;
    const sourceWidth =
      (videoRatio > ratio ? video.videoHeight * ratio : video.videoWidth) /
      digitalZoom;
    const sourceHeight = sourceWidth / ratio;
    const width = Math.round(sourceWidth);
    const height = Math.round(sourceHeight);

    const canvas = document.createElement("canvas");
    canvas.width = turned ? height : width;
    canvas.height = turned ? width : height;
    const context = canvas.getContext("2d");
    if (!context) {
      setNotice("This browser couldn’t prepare the photo. Please try again.");
      return;
    }
    if (turned) {
      // The top of the phone points left, so the picture has to turn with it.
      context.translate(0, width);
      context.rotate(-Math.PI / 2);
    }
    if (mirrored) {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(
      video,
      (video.videoWidth - sourceWidth) / 2,
      (video.videoHeight - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
      0,
      0,
      width,
      height,
    );
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setNotice("This browser couldn’t prepare the photo. Please try again.");
          return;
        }
        setPhotoFile(new File([blob], `picshow-${Date.now()}.jpg`, { type: "image/jpeg" }));
        track("capture", pose.id);
        setPhoto(URL.createObjectURL(blob));
      },
      "image/jpeg",
      0.95,
    );
  }

  const tickCountdown = useEffectEvent(() => {
    if (countdown === null) return;
    if (countdown > 1) {
      setCountdown(countdown - 1);
    } else {
      setCountdown(null);
      capturePhoto();
    }
  });
  useEffect(() => {
    if (countdown === null) return;
    const timeout = setTimeout(() => tickCountdown(), 1000);
    return () => clearTimeout(timeout);
  }, [countdown]);

  function pressShutter() {
    setNotice("");
    if (countdown !== null) setCountdown(null);
    else if (settings.timer) setCountdown(settings.timer);
    else capturePhoto();
  }

  function retake() {
    setPhotoFile(null);
    setSaveError("");
    setPhoto("");
  }

  async function savePhoto(share = false) {
    if (!photo || !photoFile) return;
    setSaveError("");
    try {
      if (share) {
        await navigator.share({ files: [photoFile] });
        track("share", pose.id);
        return;
      }
      const download = document.createElement("a");
      download.href = photo;
      download.download = photoFile.name;
      download.click();
      track("download", pose.id);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSaveError("We couldn’t save that photo. Try again.");
    }
  }

  const onCameraKey = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === "Space" && cameraReady && !photo &&
        !(event.target instanceof Element && event.target.closest("button, input, a, textarea"))) {
      event.preventDefault();
      pressShutter();
      return;
    }
    if (event.key !== "Escape") return;
    if (countdown !== null) setCountdown(null);
    else if (photo) retake();
    else if (!document.fullscreenElement) onClose();
  });
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => {
      onCameraKey(event);
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const ai = usePoseAI({
    enabled: settings.aiMatch,
    active: cameraReady && !photo,
    pose,
    catalog,
    video: videoRef,
    ratio,
    zoom: nativeZoom ? 1 : zoom,
    mirrored,
    turned,
    flipped,
  });
  const showBadge = settings.aiMatch && cameraReady && !photo && countdown === null;

  const nextPose = morePoses[(morePoses.findIndex(p => p.id === pose.id) + 1) % morePoses.length];

  function choosePose(next: CameraPose, suggested = false) {
    if (!suggested) setOriginal(next);
    setCountdown(null);
    setShowTip(true);
    setGuideHidden(false);
    onPoseChange(next);
  }

  // Without a cutout only the full photo can be shown.
  const style: GuideStyle = guide?.cutout ? settings.style : "photo";
  const opacity = settings.opacity[style];
  const placed =
    guide && stage.width ? placeGuide(guide, stage, adjustment) : null;
  const moved =
    flipped ||
    adjustment.x !== 0 ||
    adjustment.y !== 0 ||
    adjustment.scale !== 1;
  const presets = ZOOM_PRESETS.filter(
    (preset) => preset >= zoomRange.min && preset <= zoomRange.max,
  );
  if (zoomRange.min < 0.95 && zoomRange.min > 0.5) {
    presets.unshift(zoomRange.min);
  }
  const activePreset =
    presets.findLast((preset) => zoom >= preset - 0.05) ?? presets[0];
  const subjectStyle: CSSProperties | undefined = guide
    ? {
        left: `${guide.box.x * 100}%`,
        top: `${guide.box.y * 100}%`,
        width: `${guide.box.w * 100}%`,
        height: `${guide.box.h * 100}%`,
      }
    : undefined;

  return (
    <div
      aria-label={`Camera guide: ${pose.title}`}
      aria-modal="true"
      className={`cam${turned ? " is-turned" : ""}${photo ? " is-reviewing" : ""}`}
      ref={screenRef}
      tabIndex={-1}
      role="dialog"
    >
      <header className="cam-top">
        <button
          aria-label="Close camera"
          className="cam-icon"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft size={20} />
        </button>
        <h2 className="cam-title">{pose.title}</h2>
        {!pose.id.startsWith("own-") && (
          <button className="cam-icon" type="button" onClick={onFavorite}
            aria-label={saved ? "Remove pose from saved" : "Save pose"} aria-pressed={saved}>
            <Heart size={19} fill={saved ? "currentColor" : "none"} />
          </button>
        )}
        {photo && photoFile && navigator.canShare?.({ files: [photoFile] }) && (
          <button className="cam-icon" aria-label="Share photo" onClick={() => savePhoto(true)} type="button">
            <Share2 size={19} />
          </button>
        )}
        {!photo && (
          <div className="cam-top-actions">
            {torchAvailable && (
              <button
                aria-label="Flashlight"
                aria-pressed={torchOn}
                className="cam-icon"
                onClick={toggleTorch}
                type="button"
              >
                {torchOn ? <Flashlight size={19} /> : <FlashlightOff size={19} />}
              </button>
            )}
            <button
              aria-label="Show pose tip"
              aria-pressed={showTip}
              className="cam-icon"
              onClick={() => setShowTip((current) => !current)}
              type="button"
            >
              <Lightbulb size={19} />
            </button>
            <button
              aria-label={
                landscapeShot
                  ? "Landscape photo. Switch to portrait"
                  : "Portrait photo. Switch to landscape"
              }
              className="cam-orient"
              onClick={toggleLandscape}
              type="button"
            >
              <Smartphone
                className={landscapeShot ? "is-sideways" : ""}
                size={18}
              />
              <span>{landscapeShot ? "Landscape" : "Portrait"}</span>
            </button>
          </div>
        )}
      </header>

      <div className="cam-area" ref={measureArea}>
        <div
          aria-label="Viewfinder. Drag, or use the arrow keys, to move the pose."
          className="cam-frame"
          onKeyDown={handleFrameKeys}
          onPointerCancel={handlePointerEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onWheel={handleWheel}
          role="group"
          style={{ width: frameWidth, height: frameHeight }}
          tabIndex={photo ? -1 : 0}
        >
          <video
            autoPlay
            className="cam-video"
            muted
            playsInline
            ref={videoRef}
            style={{
              transform: `scale(${nativeZoom ? 1 : zoom})${mirrored ? " scaleX(-1)" : ""}`,
            }}
          />

          {settings.grid && cameraReady && (
            <div aria-hidden="true" className="cam-grid" />
          )}

          <div
            className="cam-stage"
            style={{
              width: stage.width,
              height: stage.height,
              transform: `translate(-50%, -50%)${turned ? " rotate(90deg)" : ""}`,
            }}
          >
            {guide && placed && !guideHidden && (
              <div
                aria-hidden="true"
                className={`cam-guide is-${style}`}
                style={{
                  ...placed,
                  opacity: opacity / 100,
                  transform: flipped ? "scaleX(-1)" : undefined,
                  transformOrigin: `${(guide.box.x + guide.box.w / 2) * 100}% 50%`,
                }}
              >
                {style === "photo" ? (
                  <img alt="" draggable={false} src={pose.image} />
                ) : (
                  <img
                    alt=""
                    className="cam-subject"
                    draggable={false}
                    src={style === "ghost" ? guide.cutout : guide.outline}
                    style={subjectStyle}
                  />
                )}
              </div>
            )}
            {showBadge && <MatchBadge ai={ai} />}
            {cameraReady && showTip && countdown === null && (
              <button
                className={`cam-tip${showBadge ? " is-low" : ""}`}
                onClick={() => setShowTip(false)}
                type="button"
              >
                <Lightbulb aria-hidden="true" size={15} />
                <span>
                  {turned && (
                    <strong>Turn your phone sideways, top edge to the left. </strong>
                  )}
                  {pose.tip}
                </span>
              </button>
            )}
            {countdown !== null && (
              <div
                aria-live="assertive"
                className="cam-countdown"
                key={countdown}
              >
                {countdown}
              </div>
            )}
          </div>

          {guideStatus !== "ready" && cameraReady && (
            <p className="cam-status" role="status">
              {guideStatus === "working"
                ? "Cutting out the pose…"
                : "This photo couldn’t be loaded. Try another one."}
            </p>
          )}

          {cameraError && (
            <div aria-live="polite" className="cam-message">
              <Camera size={26} />
              <p>{cameraError}</p>
              <button
                className="button button-light"
                onClick={restartCamera}
                type="button"
              >
                Try again
              </button>
            </div>
          )}
          {!cameraReady && !cameraError && (
            <div className="cam-message" role="status">
              <span className="cam-loading-dot" />
              <p>Getting your camera ready…</p>
            </div>
          )}

          {cameraReady && (
            <div aria-label="Camera zoom" className="cam-zoom" role="group">
              {presets.map((preset) => {
                const isActive = preset === activePreset;
                return (
                  <button
                    aria-label={`Zoom ${preset.toFixed(1)} times`}
                    aria-pressed={isActive}
                    key={preset}
                    onClick={() => changeZoom(preset)}
                    type="button"
                  >
                    <span>
                      {formatZoom(isActive ? zoom : preset)}
                      {isActive && "×"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {photo && (
          <img alt="The photo you just took" className="cam-photo" src={photo} />
        )}
      </div>

      {photo ? (
        <div className="cam-review">
          <p>
            <Check aria-hidden="true" size={16} /> The guide isn’t in your photo.
          </p>
          <div>
            <button className="button button-outline" onClick={retake} type="button">
              <RotateCcw size={17} /> Retake
            </button>
            <button className="button button-light" onClick={() => savePhoto()} type="button">
              <Download size={17} /> Save photo
            </button>
          </div>
          {saveError && <p role="alert">{saveError}</p>}
        </div>
      ) : (
        <>
          <div className="cam-tools">
            {tool && (
              <div className="cam-panel">
                {tool === "coach" && (cameraReady ? (
                  <PoseIdeas ai={ai} pose={pose} original={original} flipped={flipped}
                    choose={(next) => choosePose(next, next.id !== original.id)}
                    setEnabled={(on) => updateSettings({ aiMatch: on })} />
                ) : <p>Start your camera to match a pose.</p>)}
                {tool === "guide" && (
                  <>
                    <div aria-label="Guide style" className="cam-segment" role="group">
                      {STYLES.map((option) => (
                        <button
                          aria-pressed={style === option.id}
                          disabled={option.id !== "photo" && !guide?.cutout}
                          key={option.id}
                          onClick={() => updateSettings({ style: option.id })}
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <label className="cam-slider">
                      <span>Visibility</span>
                      <input
                        max={100}
                        min={10}
                        onChange={(event) =>
                          updateSettings({
                            opacity: {
                              ...settings.opacity,
                              [style]: Number(event.target.value),
                            },
                          })
                        }
                        type="range"
                        value={opacity}
                      />
                      <output>{opacity}%</output>
                    </label>
                  </>
                )}
                {tool === "fit" && (
                  <>
                    <label className="cam-slider">
                      <span>Pose size</span>
                      <input
                        max={MAX_SCALE * 100}
                        min={MIN_SCALE * 100}
                        onChange={(event) =>
                          setAdjustment({
                            ...adjustment,
                            scale: Number(event.target.value) / 100,
                          })
                        }
                        type="range"
                        value={Math.round(adjustment.scale * 100)}
                      />
                      <output>{Math.round(adjustment.scale * 100)}%</output>
                    </label>
                    <div className="cam-row">
                      <span>Drag to move, pinch to resize</span>
                      <button
                        aria-pressed={flipped}
                        onClick={() => setFlipped((current) => !current)}
                        type="button"
                      >
                        <FlipHorizontal2 size={16} /> Flip
                      </button>
                      <button
                        disabled={!moved}
                        onClick={() => {
                          setFlipped(false);
                          setAdjustment(DEFAULT_ADJUSTMENT);
                        }}
                        type="button"
                      >
                        <RotateCcw size={15} /> Reset
                      </button>
                    </div>
                  </>
                )}
                {tool === "frame" && (
                  <div className="cam-row">
                    <div aria-label="Photo shape" className="cam-segment" role="group">
                      {(Object.keys(RATIOS) as FrameRatio[]).map((option) => (
                        <button
                          aria-pressed={settings.ratio === option}
                          key={option}
                          onClick={() => updateSettings({ ratio: option })}
                          type="button"
                        >
                          {landscapeShot
                            ? option.split(":").reverse().join(":")
                            : option}
                        </button>
                      ))}
                    </div>
                    <button
                      aria-pressed={settings.grid}
                      onClick={() => updateSettings({ grid: !settings.grid })}
                      type="button"
                    >
                      Grid
                    </button>
                  </div>
                )}
                {tool === "poses" && (
                  <div className="cam-strip">
                    {morePoses.map((option) => (
                      <button
                        aria-label={option.title}
                        aria-pressed={option.id === pose.id}
                        key={option.id}
                        onClick={() => choosePose(option)}
                        type="button"
                      >
                        <img alt="" loading="lazy" src={option.thumb} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div aria-label="Camera tools" className="cam-tabs" role="group">
              {TOOLS.map(({ id, label, icon: Icon }) => (
                <button
                  title={id === "coach" ? "Live pose score and poses that suit you, on this device" : label}
                  aria-expanded={tool === id}
                  key={id}
                  onClick={() => setTool(tool === id ? null : id)}
                  type="button"
                >
                  <Icon aria-hidden="true" size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="cam-shoot">
            <button
              aria-label={
                settings.timer ? `Timer: ${settings.timer} seconds` : "Timer off"
              }
              aria-pressed={settings.timer > 0}
              className="cam-icon"
              onClick={() =>
                updateSettings({
                  timer: settings.timer === 0 ? 3 : settings.timer === 3 ? 10 : 0,
                })
              }
              type="button"
            >
              {settings.timer ? <b>{settings.timer}s</b> : <Timer size={20} />}
            </button>
            <button
              aria-label={guideHidden ? "Show the guide" : "Hide the guide"}
              aria-pressed={guideHidden}
              className="cam-icon"
              onClick={() => setGuideHidden((current) => !current)}
              type="button"
            >
              {guideHidden ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
            <button
              aria-label={countdown === null ? "Take photo" : "Cancel timer"}
              aria-keyshortcuts="Space"
              title="Take photo (Space)"
              className={`cam-shutter${countdown === null ? "" : " is-counting"}`}
              disabled={!cameraReady}
              onClick={pressShutter}
              type="button"
            >
              <span />
            </button>
            <button
              aria-label="Switch camera"
              className="cam-icon"
              onClick={switchCamera}
              type="button"
            >
              <SwitchCamera size={20} />
            </button>
            <button
              aria-label="Next pose"
              className="cam-next"
              disabled={morePoses.length < 2}
              onClick={() => choosePose(nextPose)}
              type="button"
            >
              <img alt="" src={nextPose?.thumb ?? pose.thumb} />
              <span>Next</span>
            </button>
          </div>
          {notice && (
            <p className="cam-notice" role="status">
              {notice}
            </p>
          )}
        </>
      )}
    </div>
  );
}
