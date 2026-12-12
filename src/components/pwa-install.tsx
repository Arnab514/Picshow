"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaInstall() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null,
  );
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Posely service worker registration failed:", error);
      });
    }

    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleInstallAvailable);
    return () =>
      window.removeEventListener("beforeinstallprompt", handleInstallAvailable);
  }, []);

  async function install() {
    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }

    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  return (
    <>
      <button className="install-button" onClick={install} type="button">
        <Download aria-hidden="true" size={15} />
        <span>Install app</span>
      </button>
      {showInstructions && (
        <div
          className="dialog-backdrop install-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowInstructions(false);
          }}
          role="presentation"
        >
          <section
            aria-labelledby="install-title"
            aria-modal="true"
            className="install-dialog"
            role="dialog"
          >
            <button
              aria-label="Close install instructions"
              className="icon-button dialog-close"
              onClick={() => setShowInstructions(false)}
              type="button"
            >
              ×
            </button>
            <span className="install-icon">
              <Smartphone size={22} />
            </span>
            <h2 id="install-title">Take Posely with you</h2>
            <p>
              {typeof navigator !== "undefined" &&
              /iPhone|iPad|iPod/i.test(navigator.userAgent)
                ? "In Safari, tap Share, then choose “Add to Home Screen”."
                : "Open your browser menu and choose “Install app” or “Add to Home screen”."}
            </p>
            <button
              className="button button-dark"
              onClick={() => setShowInstructions(false)}
              type="button"
            >
              Got it
            </button>
          </section>
        </div>
      )}
    </>
  );
}
