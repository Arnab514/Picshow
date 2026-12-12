"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  Download,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react";
import type { Pose } from "@/lib/poses";

type PoseCameraProps = {
  pose: Pose;
  onClose: () => void;
};

export function PoseCamera({ pose, onClose }: PoseCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoBlobRef = useRef<Blob | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [guideOpacity, setGuideOpacity] = useState(55);
  const [mirrorGuide, setMirrorGuide] = useState(false);
  const [photo, setPhoto] = useState("");
  const [saveError, setSaveError] = useState("");
  const [retryAttempt, setRetryAttempt] = useState(0);

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );

  useEffect(() => {
    if (photo) return;

    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Your browser does not support camera access. Open Posely in a recent mobile browser over HTTPS.",
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            height: { ideal: 1920 },
            width: { ideal: 1080 },
          },
        });

        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraReady(true);
      } catch (error) {
        if (!active) return;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        const name = error instanceof DOMException ? error.name : "";
        setCameraError(
          name === "NotAllowedError" || name === "PermissionDeniedError"
            ? "Camera access is off. Allow camera access in your browser settings, then try again."
            : "We couldn’t start your camera. Check that it isn’t being used by another app.",
        );
      }
    }

    void startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [facingMode, photo, retryAttempt]);

  function switchCamera() {
    setCameraError("");
    setCameraReady(false);
    setFacingMode((current) =>
      current === "user" ? "environment" : "user",
    );
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const frame = frameRef.current;
    const frameWidth = frame?.clientWidth ?? video.videoWidth;
    const frameHeight = frame?.clientHeight ?? video.videoHeight;
    const frameRatio = frameWidth / frameHeight;
    const videoRatio = video.videoWidth / video.videoHeight;
    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = video.videoWidth;
    let sourceHeight = video.videoHeight;

    if (videoRatio > frameRatio) {
      sourceWidth = video.videoHeight * frameRatio;
      sourceX = (video.videoWidth - sourceWidth) / 2;
    } else {
      sourceHeight = video.videoWidth / frameRatio;
      sourceY = (video.videoHeight - sourceHeight) / 2;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sourceWidth);
    canvas.height = Math.round(sourceHeight);
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("This browser couldn’t prepare the photo. Please try again.");
      return;
    }

    if (facingMode === "user") {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(
      video,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("This browser couldn’t prepare the photo. Please try again.");
          return;
        }
        photoBlobRef.current = blob;
        setCameraReady(false);
        setPhoto(URL.createObjectURL(blob));
      },
      "image/jpeg",
      0.94,
    );
  }

  async function savePhoto() {
    if (!photo || !photoBlobRef.current) return;
    setSaveError("");

    try {
      const file = new File([photoBlobRef.current], `posely-${pose.id}.jpg`, {
        type: photoBlobRef.current.type,
      });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: pose.title });
        return;
      }

      const download = document.createElement("a");
      download.href = photo;
      download.download = `posely-${pose.id}.jpg`;
      download.click();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSaveError(
        error instanceof Error ? error.message : "We couldn’t save that photo. Try again.",
      );
    }
  }

  return (
    <div className="camera-screen">
      <header className="camera-header">
        <button
          aria-label="Close camera"
          className="camera-back"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <span className="camera-eyebrow">POSE GUIDE</span>
          <h2>{pose.title}</h2>
        </div>
        <button
          aria-label={
            facingMode === "user" ? "Switch to rear camera" : "Switch to front camera"
          }
          className="camera-flip"
          disabled={Boolean(photo)}
          onClick={switchCamera}
          type="button"
        >
          <RotateCw size={19} />
        </button>
      </header>

      <main className="camera-main">
        <div
          className={`camera-frame${photo ? " has-photo" : ""}`}
          ref={frameRef}
        >
          {photo ? (
            <div
              aria-label="Your captured pose"
              className="captured-photo"
              role="img"
              style={{ backgroundImage: `url("${photo}")` }}
            />
          ) : (
            <>
              <video
                autoPlay
                className={`camera-video${facingMode === "user" ? " is-mirrored" : ""}`}
                muted
                playsInline
                ref={videoRef}
              />
              {cameraReady && (
                <div
                  aria-hidden="true"
                  className={`pose-overlay${mirrorGuide ? " is-mirrored" : ""}`}
                  style={{
                    backgroundImage: `url("${pose.image}")`,
                    opacity: guideOpacity / 100,
                  }}
                />
              )}
              {cameraReady && (
                <div className="camera-guide-tip">
                  <span>TRY THIS</span>
                  <p>{pose.tip}</p>
                </div>
              )}
              {cameraError && (
                <div aria-live="polite" className="camera-error">
                  <span className="camera-error-icon">
                    <Camera size={22} />
                  </span>
                  <p>{cameraError}</p>
                  <button
                    className="button button-light"
                    onClick={() => {
                      setCameraError("");
                      setCameraReady(false);
                      setRetryAttempt((attempt) => attempt + 1);
                    }}
                    type="button"
                  >
                    Try again
                  </button>
                </div>
              )}
              {!cameraReady && !cameraError && (
                <div className="camera-loading">
                  <span className="loading-dot" />
                  <p>Getting your camera ready…</p>
                </div>
              )}
              {cameraReady && (
                <div className="camera-live-label">
                  <span /> Live camera
                </div>
              )}
            </>
          )}
          {!photo && cameraReady && (
            <div className="camera-grid" aria-hidden="true">
              <span />
              <span />
            </div>
          )}
        </div>

        <div className="camera-controls">
          {!photo ? (
            <>
              <div className="guide-options" aria-label="Pose guide options">
                <div className="guide-mode-label">
                  <Camera aria-hidden="true" size={17} />
                  <span>Photo reference</span>
                </div>
                <button
                  aria-pressed={mirrorGuide}
                  className={`mirror-guide${mirrorGuide ? " is-selected" : ""}`}
                  onClick={() => setMirrorGuide((current) => !current)}
                  type="button"
                >
                  <span aria-hidden="true">↔</span>
                  Mirror pose
                </button>
              </div>
              <div className="opacity-control">
                <div>
                  <label htmlFor="guide-opacity">Photo visibility</label>
                  <span>{guideOpacity}%</span>
                </div>
                <input
                  id="guide-opacity"
                  max="85"
                  min="20"
                  onChange={(event) => setGuideOpacity(Number(event.target.value))}
                  type="range"
                  value={guideOpacity}
                />
              </div>
              <div className="capture-row">
                <button
                  aria-label={
                    facingMode === "user"
                      ? "Switch to rear camera"
                      : "Switch to front camera"
                  }
                  className="camera-control-secondary"
                  onClick={switchCamera}
                  type="button"
                >
                  <RotateCw size={20} />
                </button>
                <button
                  aria-label="Take photo"
                  className="shutter"
                  disabled={!cameraReady}
                  onClick={capturePhoto}
                  type="button"
                >
                  <span />
                </button>
                <span className="camera-control-spacer" aria-hidden="true" />
              </div>
              <p className="camera-hint">
                Match the photo and your pose tip. The reference won’t be in your photo.
              </p>
            </>
          ) : (
            <>
              <div className="photo-success">
                <span>
                  <Check size={16} />
                </span>
                Nice one. Your pose looks great.
              </div>
              <div className="photo-actions">
                <button
                  className="button button-outline"
                  onClick={() => {
                    photoBlobRef.current = null;
                    setSaveError("");
                    setPhoto("");
                  }}
                  type="button"
                >
                  <RotateCcw size={17} /> Retake
                </button>
                <button
                  className="button button-light"
                  onClick={savePhoto}
                  type="button"
                >
                  <Download size={17} /> Save photo
                </button>
              </div>
              {saveError && <p className="save-error">{saveError}</p>}
              <p className="camera-hint">Your photo stays on this device.</p>
            </>
          )}
        </div>
      </main>
      <button
        aria-label="Close camera"
        className="camera-exit"
        onClick={onClose}
        type="button"
      >
        <X size={18} />
      </button>
    </div>
  );
}
