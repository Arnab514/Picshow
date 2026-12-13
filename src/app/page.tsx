"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import {
  ArrowDown,
  ArrowRight,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Heart,
  LogOut,
  MoveUpRight,
  Sparkles,
} from "lucide-react";
import { AuthModal } from "@/components/auth-modal";
import { PoseCamera } from "@/components/pose-camera";
import { PwaInstall } from "@/components/pwa-install";
import { categories, poses, type Pose, type PoseCategory } from "@/lib/poses";
import { saveFavorites, useFavorites } from "@/lib/favorites";
import { getSupabaseClient } from "@/lib/supabase";

type CategoryFilter = "All poses" | "Saved" | PoseCategory;

const categorySymbols: Record<PoseCategory, string> = {
  Aesthetic: "✦",
  Travel: "↗",
  Bike: "↗",
  Car: "↗",
  Couples: "♡",
  Wedding: "✳",
  Friends: "✦",
  Portraits: "◌",
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function Home() {
  const [activeCategory, setActiveCategory] =
    useState<CategoryFilter>("All poses");
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const favorites = useFavorites();
  const [selectedPose, setSelectedPose] = useState<Pose | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accountMessage, setAccountMessage] = useState("");

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Could not restore the Posely session:", error.message);
      }
      if (active) setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const filteredPoses = useMemo(() => {
    const query = search.trim().toLowerCase();
    return poses.filter((pose) => {
      const matchesCategory =
        activeCategory === "All poses" ||
        (activeCategory === "Saved"
          ? favorites.includes(pose.id)
          : pose.category === activeCategory &&
            (!activeSubcategory || pose.subcategory === activeSubcategory));
      const matchesSearch =
        !query ||
        `${pose.title} ${pose.category} ${pose.subcategory} ${pose.description}`
          .toLowerCase()
          .includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, activeSubcategory, favorites, search]);

  const subcategories =
    activeCategory !== "All poses" && activeCategory !== "Saved"
      ? [...new Set(
          poses
            .filter((pose) => pose.category === activeCategory)
            .map((pose) => pose.subcategory),
        )]
      : [];

  function toggleFavorite(poseId: string) {
    const nextFavorites = favorites.includes(poseId)
      ? favorites.filter((id) => id !== poseId)
      : [...favorites, poseId];
    try {
      saveFavorites(nextFavorites);
    } catch (error) {
      console.error("Could not save your Posely favourites:", error);
      setAccountMessage("Your browser couldn’t save this favourite.");
    }
  }

  async function signOut() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setAccountMessage(`Couldn't sign out: ${error.message}`);
      } else {
        setAccountMessage("");
      }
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

  function displaySaved() {
    setActiveCategory("Saved");
    setActiveSubcategory(null);
    setSearch("");
    scrollToPoses();
  }

  function selectCategory(category: CategoryFilter) {
    setActiveCategory(category);
    setActiveSubcategory(null);
  }

  const displayName =
    user?.user_metadata.display_name?.toString().trim() ||
    user?.email?.split("@")[0] ||
    "there";

  return (
    <div className="site-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Posely home">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span>posely</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a className="nav-active" href="#pose-library">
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
            <div className="hero-photo hero-photo-main" role="img" aria-label="Friends sharing a moment outdoors">
              <div className="photo-caption">
                <span className="caption-dot" />
                THE IN-BETWEEN
              </div>
            </div>
            <div className="hero-photo hero-photo-small" role="img" aria-label="A relaxed portrait in warm light" />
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
            <span className="hero-doodle" aria-hidden="true">✳</span>
          </div>
        </section>

        <section className="trust-strip" aria-label="Posely benefits">
          <span><Check size={14} /> No complicated setups</span>
          <i />
          <span><Check size={14} /> No photo uploads</span>
          <i />
          <span><Check size={14} /> Made for your phone</span>
        </section>

        <section className="library-section" id="pose-library">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR NEXT CAMERA ROLL FAVOURITE</span>
              <h2>Find a pose for <em>the moment.</em></h2>
            </div>
            <label className="search-field">
              <svg
                aria-hidden="true"
                fill="none"
                height="17"
                viewBox="0 0 24 24"
                width="17"
              >
                <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
                <path d="m16 16 4.1 4.1" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
              </svg>
              <input
                aria-label="Search poses"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search a moment…"
                value={search}
              />
              <kbd>/</kbd>
            </label>
          </div>

          <div className="library-toolbar">
            <div className="category-list" aria-label="Filter poses">
              <button
                aria-pressed={activeCategory === "All poses"}
                className={`category-chip${activeCategory === "All poses" ? " is-active" : ""}`}
                onClick={() => selectCategory("All poses")}
                type="button"
              >
                <Sparkles aria-hidden="true" size={14} />
                All poses
              </button>
              {categories.map((category) => (
                <button
                  aria-pressed={activeCategory === category}
                  className={`category-chip${activeCategory === category ? " is-active" : ""}`}
                  key={category}
                  onClick={() => selectCategory(category)}
                  type="button"
                >
                  <span aria-hidden="true" className="category-symbol">
                    {categorySymbols[category]}
                  </span>
                  {category}
                </button>
              ))}
            </div>
            <button
              aria-pressed={activeCategory === "Saved"}
              className={`saved-filter${activeCategory === "Saved" ? " is-active" : ""}`}
              onClick={displaySaved}
              type="button"
            >
              <Bookmark aria-hidden="true" size={15} />
              Saved
              {favorites.length > 0 && (
                <span className="saved-count">{favorites.length}</span>
              )}
            </button>
          </div>
          {subcategories.length > 0 && (
            <div className="subcategory-list" aria-label={`${activeCategory} subcategories`}>
              <button
                aria-pressed={activeSubcategory === null}
                className={`subcategory-chip${activeSubcategory === null ? " is-active" : ""}`}
                onClick={() => setActiveSubcategory(null)}
                type="button"
              >
                All {activeCategory.toLowerCase()}
              </button>
              {subcategories.map((subcategory) => (
                <button
                  aria-pressed={activeSubcategory === subcategory}
                  className={`subcategory-chip${activeSubcategory === subcategory ? " is-active" : ""}`}
                  key={subcategory}
                  onClick={() => setActiveSubcategory(subcategory)}
                  type="button"
                >
                  {subcategory}
                </button>
              ))}
            </div>
          )}

          {filteredPoses.length > 0 ? (
            <div className="pose-grid">
              {filteredPoses.map((pose) => (
                <article className="pose-card" key={pose.id}>
                  <button
                    aria-label={`Try ${pose.title}`}
                    className="pose-card-image"
                    onClick={() => setSelectedPose(pose)}
                    style={{ backgroundImage: `url("${pose.image}")` }}
                    type="button"
                  >
                    <span className="card-index">{pose.count}</span>
                    <span className="card-image-action">
                      <Camera aria-hidden="true" size={15} />
                    </span>
                    <span className="card-category">
                      <span aria-hidden="true">{categorySymbols[pose.category]}</span>
                      {pose.category} · {pose.subcategory}
                    </span>
                  </button>
                  <div className="pose-card-info">
                    <div className="pose-card-title">
                      <button
                        className="pose-title-button"
                        onClick={() => setSelectedPose(pose)}
                        type="button"
                      >
                        <h3>{pose.title}</h3>
                        <ChevronRight aria-hidden="true" size={17} />
                      </button>
                      <button
                        aria-label={
                          favorites.includes(pose.id)
                            ? `Remove ${pose.title} from saved`
                            : `Save ${pose.title}`
                        }
                        aria-pressed={favorites.includes(pose.id)}
                        className={`favorite-button${favorites.includes(pose.id) ? " is-favorite" : ""}`}
                        onClick={() => toggleFavorite(pose.id)}
                        type="button"
                      >
                        <Heart
                          aria-hidden="true"
                          fill={favorites.includes(pose.id) ? "currentColor" : "none"}
                          size={18}
                        />
                      </button>
                    </div>
                    <p>{pose.description}</p>
                    <button
                      className="try-pose-link"
                      onClick={() => setSelectedPose(pose)}
                      type="button"
                    >
                      Try this pose <ArrowRight aria-hidden="true" size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-library">
              <span className="empty-icon">
                {activeCategory === "Saved" ? <Heart size={20} /> : <Sparkles size={20} />}
              </span>
              <h3>
                {activeCategory === "Saved"
                  ? "Your little collection starts here."
                  : "No poses found just yet."}
              </h3>
              <p>
                {activeCategory === "Saved"
                  ? "Tap the heart on a pose to keep it close."
                  : "Try another search or choose a different moment."}
              </p>
              {activeCategory === "Saved" && (
                <button
                  className="text-link"
                  onClick={() => selectCategory("All poses")}
                  type="button"
                >
                  Explore all poses <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
          <p className="library-footnote">
            <span className="footnote-sparkle">✳</span>
            {poses.length} little reminders that you don’t have to know what to do with your hands.
          </p>
        </section>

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
                <p>Find a pose for wherever the day takes you.</p>
              </div>
            </article>
            <article className="step-card">
              <span className="step-number">02</span>
              <span className="step-icon"><Camera size={19} /></span>
              <div>
                <h3>Line up your shot</h3>
                <p>The pose photo appears over your live camera.</p>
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
          <div className="closing-flower" aria-hidden="true">✳</div>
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

      <footer className="site-footer">
        <Link className="brand footer-brand" href="/" aria-label="Posely home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>posely</span>
        </Link>
        <p>Made for the moments you want to remember.</p>
        <a href="#pose-library">Back to the poses <ArrowDown size={14} /></a>
      </footer>

      <nav className="mobile-nav" aria-label="Quick navigation">
        <a className="mobile-nav-active" href="#pose-library">
          <Camera size={19} /><span>Explore</span>
        </a>
        <button onClick={displaySaved} type="button">
          <Bookmark size={19} /><span>Saved</span>
        </button>
        <button onClick={() => setAuthOpen(true)} type="button">
          <span className="mobile-user-icon">{user ? initials(displayName) : "＋"}</span>
          <span>{user ? "Account" : "Sign in"}</span>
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
      {selectedPose && (
        <PoseCamera pose={selectedPose} onClose={() => setSelectedPose(null)} />
      )}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
