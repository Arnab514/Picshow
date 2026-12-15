"use client";

import { useState } from "react";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

import {
  Asterisk,
  ArrowDown,
  ArrowRight,
  Bookmark,
  Camera,
  Check,
  Heart,
  LogOut,
  MoveUpRight,
  Sparkles,
} from "lucide-react";
import { AuthModal } from "@/components/auth-modal";
import { PoseCamera } from "@/components/pose-camera";
import { PoseLibrary, type LibraryView } from "@/components/pose-library";
import { PwaInstall } from "@/components/pwa-install";
import type { CameraPose } from "@/lib/pose-guide";
import { track } from "@/lib/activity";
import { logout, useAccount } from "@/lib/api";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function Home() {
  const [view, setView] = useState<LibraryView>("Explore");
  // Bumped to clear the library's search and filters from outside it.
  const [libraryKey, setLibraryKey] = useState(0);
  const [camera, setCamera] = useState<{
    pose: CameraPose;
    morePoses: CameraPose[];
  } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const user = useAccount()?.user;
  const [accountMessage, setAccountMessage] = useState("");

  async function signOut() {
    try {
      await logout();
      setAccountMessage("");
    } catch (error) {
      setAccountMessage(
        error instanceof Error ? error.message : "Couldn't sign out. Try again.",
      );
    }
  }

  function scrollToPoses() {
    document.getElementById("pose-library")?.scrollIntoView({
      behavior: "smooth",
    });
  }

  function openLibrary(nextView: LibraryView) {
    setView(nextView);
    setLibraryKey((key) => key + 1);
    scrollToPoses();
  }

  const displayName =
    user?.name ||
    user?.email?.split("@")[0] ||
    "there";

  return (
    <div className="site-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Picshow home">
          <span className="brand-mark" aria-hidden="true" />
          <span>picshow</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a className="nav-active" href="#pose-library" onClick={() => openLibrary("Explore")}>
            Explore poses
          </a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="header-actions">
          <PwaInstall />
          {user ? (
            <button
              aria-label={`Sign out ${displayName}`}
              className="account-pill"
              onClick={signOut}
              title="Sign out"
              type="button"
            >
              <span className="account-avatar">{initials(displayName)}</span>
              <span className="account-name">{displayName}</span>
              <LogOut aria-hidden="true" size={15} />
            </button>
          ) : (
            <button
              className="sign-in-button"
              onClick={() => setAuthOpen(true)}
              type="button"
            >
              Sign in <MoveUpRight aria-hidden="true" size={15} />
            </button>
          )}
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span className="kicker-sparkle">
                <Sparkles aria-hidden="true" size={13} />
              </span>
              A LITTLE MORE YOU IN EVERY PHOTO
            </div>
            <h1>
              Find your
              <br />
              <span>good angle.</span>
            </h1>
            <p className="hero-description">
              The pose is right there. Just follow along, feel like yourself,
              and keep the moment.
            </p>
            <div className="hero-buttons">
              <button
                className="button button-dark hero-cta"
                onClick={scrollToPoses}
                type="button"
              >
                Find your pose <ArrowRight aria-hidden="true" size={17} />
              </button>
              <a className="text-link" href="#how-it-works">
                How it works <ArrowDown aria-hidden="true" size={15} />
              </a>
            </div>
            <div className="hero-note">
              <span className="note-check">
                <Check aria-hidden="true" size={12} />
              </span>
              Free to try <span className="note-dot">·</span> Photos stay yours
            </div>
          </div>
          <div className="hero-art">
            <div className="hero-photo hero-photo-main" role="img" aria-label="A woman in a saree holding marigolds outside a temple">
              <div className="photo-caption">
                <span className="caption-dot" />
                THE IN-BETWEEN
              </div>
            </div>
            <div className="hero-photo hero-photo-small" role="img" aria-label="A rider leaning on a motorcycle at a mountain café" />
            <div className="pose-note-card">
              <span className="pose-note-icon">
                <Camera aria-hidden="true" size={17} />
              </span>
              <span>
                <strong>Your pose, your moment</strong>
                <small>A guide that disappears in your photo</small>
              </span>
              <span className="pose-note-check">
                <Check aria-hidden="true" size={13} />
              </span>
            </div>
            <div className="hero-sticker" aria-hidden="true">
              <span>LOOK</span>
              <span className="sticker-heart">♡</span>
              <span>LIKE YOU</span>
            </div>
            <Asterisk className="hero-doodle" aria-hidden="true" size="1em" strokeWidth={3} />
          </div>
        </section>

        <section className="trust-strip" aria-label="Picshow benefits">
          <span><Check size={14} /> No complicated setups</span>
          <i />
          <span><Check size={14} /> No photo uploads</span>
          <i />
          <span><Check size={14} /> Made for your phone</span>
        </section>

        <PoseLibrary
          key={libraryKey}
          onMessage={setAccountMessage}
          signedIn={!!user}
          onSignIn={() => setAuthOpen(true)}
          onOpen={(pose, morePoses) => {
            if (!user) return;
            track("pose_open", pose.id);
            setCamera({ pose, morePoses });
          }}
          onViewChange={setView}
          view={view}
        />

        <section className="how-section" id="how-it-works">
          <div className="how-intro">
            <span className="eyebrow">EASY AS ONE, TWO, THREE</span>
            <h2>Less “what do I do?”<br /><em>More “that’s so us.”</em></h2>
            <p>
              A gentle guide in your camera. You stay in the moment; we’ll help
              with the posing part.
            </p>
            <button className="button button-dark" onClick={scrollToPoses} type="button">
              Pick a pose <ArrowRight size={16} />
            </button>
          </div>
          <div className="steps-list">
            <article className="step-card">
              <span className="step-number">01</span>
              <span className="step-icon"><Sparkles size={19} /></span>
              <div>
                <h3>Pick your moment</h3>
                <p>Search a place, a ride or a mood, or bring your own photo.</p>
              </div>
            </article>
            <article className="step-card">
              <span className="step-number">02</span>
              <span className="step-icon"><Camera size={19} /></span>
              <div>
                <h3>Line up your shot</h3>
                <p>Drag and resize the outline until it fits your scene.</p>
              </div>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <span className="step-icon"><Heart size={19} /></span>
              <div>
                <h3>Keep the real thing</h3>
                <p>Take the photo. The guide stays behind.</p>
              </div>
            </article>
          </div>
          <div className="how-decoration" aria-hidden="true">♡</div>
        </section>

        <section className="closing-banner">
          <Asterisk className="closing-flower" aria-hidden="true" size="1em" strokeWidth={3} />
          <div>
            <span className="eyebrow">A LITTLE NUDGE, THAT’S ALL</span>
            <h2>Go make a memory.</h2>
            <p>The best pose is the one that still feels like you.</p>
          </div>
          <button className="button button-light" onClick={scrollToPoses} type="button">
            Find your pose <ArrowRight size={16} />
          </button>
        </section>
      </main>

      <SiteFooter />

      <nav className="mobile-nav" aria-label="Quick navigation">
        <a className={view !== "Saved" ? "mobile-nav-active" : ""} href="#pose-library" onClick={() => openLibrary("Explore")}>
          <Camera size={19} /><span>Explore</span>
        </a>
        <button className={view === "Saved" ? "mobile-nav-active" : ""} onClick={() => openLibrary("Saved")} type="button">
          <Bookmark size={19} /><span>Saved</span>
        </button>
        <button onClick={user ? signOut : () => setAuthOpen(true)} type="button">
          <span className="mobile-user-icon">{user ? initials(displayName) : "＋"}</span>
          <span>{user ? "Sign out" : "Sign in"}</span>
        </button>
      </nav>

      {accountMessage && (
        <div className="toast-message" role="status">
          {accountMessage}
          <button
            aria-label="Dismiss message"
            onClick={() => setAccountMessage("")}
            type="button"
          >
            ×
          </button>
        </div>
      )}
      {camera && user && (
        <PoseCamera
          morePoses={camera.morePoses}
          onClose={() => setCamera(null)}
          onPoseChange={(pose) => {
            track("pose_open", pose.id);
            setCamera({ ...camera, pose });
          }}
          pose={camera.pose}
        />
      )}
      {authOpen && <AuthModal signedIn={!!user} onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
