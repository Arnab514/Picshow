"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, AtSign, LockKeyhole, X } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

type AuthModalProps = {
  onClose: () => void;
};

export function AuthModal({ onClose }: AuthModalProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError(
        "Connect your Supabase project first. Add its URL and anon key to .env.local.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() } },
        });

        if (signUpError) throw signUpError;
        if (data.session) {
          onClose();
        } else {
          setMessage("Check your inbox to confirm your email and finish signing up.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) throw signInError;
        onClose();
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We couldn't complete that request. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="dialog-backdrop auth-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="auth-title"
        aria-modal="true"
        className="auth-dialog"
        role="dialog"
      >
        <button
          aria-label="Close sign in"
          className="icon-button auth-close"
          onClick={onClose}
          type="button"
        >
          <X size={19} />
        </button>
        <Link className="brand auth-brand" href="/" aria-label="Posely home">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span>posely</span>
        </Link>
        <div className="auth-heading">
          <span className="eyebrow">YOUR LITTLE POSE BOOK</span>
          <h2 id="auth-title">{isSignUp ? "Make it yours." : "Welcome back."}</h2>
          <p>
            {isSignUp
              ? "Save your favourite poses and keep your inspiration close."
              : "Sign in to pick up right where you left off."}
          </p>
        </div>
        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignUp && (
            <label>
              <span>Your name</span>
              <input
                autoComplete="name"
                onChange={(event) => setName(event.target.value)}
                placeholder="Alex Morgan"
                required
                value={name}
              />
            </label>
          )}
          <label>
            <span>Email address</span>
            <span className="input-wrap">
              <AtSign aria-hidden="true" size={17} />
              <input
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </span>
          </label>
          <label>
            <span>Password</span>
            <span className="input-wrap">
              <LockKeyhole aria-hidden="true" size={17} />
              <input
                autoComplete={isSignUp ? "new-password" : "current-password"}
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                required
                type="password"
                value={password}
              />
            </span>
          </label>
          {error && <p className="form-message form-error">{error}</p>}
          {message && <p className="form-message form-success">{message}</p>}
          <button className="button button-dark auth-submit" disabled={isSubmitting}>
            {isSubmitting
              ? "One moment…"
              : isSignUp
                ? "Create your account"
                : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {isSignUp ? "Already have an account?" : "New to Posely?"}{" "}
          <button
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError("");
              setMessage("");
            }}
            type="button"
          >
            {isSignUp ? "Sign in" : "Create an account"}
          </button>
        </p>
        <button className="auth-back" onClick={onClose} type="button">
          <ArrowLeft size={15} /> Keep exploring
        </button>
      </section>
    </div>
  );
}
