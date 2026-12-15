"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, AtSign, LockKeyhole, MailCheck, X } from "lucide-react";
import { clearReturnPoint } from "@/lib/pose-return";
import { api, accountChanged } from "@/lib/api";

export function AuthReturn() {
  const params = useSearchParams();
  const reason = params.get("auth");
  if (reason !== "email" && reason !== "google") return null;
  return <AuthModal initialError={reason === "email"
    ? "We couldn’t finish signing you in here. If you confirmed your email in another browser, sign in below. Otherwise open the latest link in the browser where you registered."
    : "Google sign-in didn’t finish. Try again or sign in with email."}
    onClose={() => window.history.replaceState(null, "", window.location.pathname)} />;
}

export function AuthModal({ onClose, initialError = "", signedIn }: { onClose: () => void; initialError?: string; signedIn?: boolean }) {
  useEffect(() => { if (signedIn) onClose(); }, [signedIn, onClose]);
  const admin = usePathname() === "/admin";
  function dismiss() {
    if (!admin) clearReturnPoint();
    onClose();
  }
  const [isSignUp, setIsSignUp] = useState(false);
  const [sent, setSent] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await api<{ confirmationSent?: boolean }>(
        isSignUp ? "auth/register" : "auth/login", "POST", { email, password, name, admin },
      );
      if (result.confirmationSent) {
        setSent(true);
        setPassword("");
      } else {
        accountChanged();
        onClose();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function switchMode(signUp: boolean) {
    setSent(false);
    setIsSignUp(signUp);
    setError("");
    setPassword("");
  }

  return (
    <div className="dialog-backdrop auth-backdrop" role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) dismiss(); }}
      onKeyDown={event => { if (event.key === "Escape") dismiss(); }}>
      <section aria-labelledby="auth-title" aria-modal="true" className="auth-dialog" role="dialog">
        <button aria-label="Close sign in" className="icon-button auth-close" onClick={dismiss} type="button">
          <X size={19} />
        </button>
        <Link className="brand auth-brand" href="/" aria-label="Picshow home">
          <span className="brand-mark" aria-hidden="true" />
          <span>picshow</span>
        </Link>
        <div className="auth-heading">
          {sent ? <MailCheck aria-hidden="true" /> : <span className="eyebrow">YOUR LITTLE POSE BOOK</span>}
          <h2 id="auth-title">{sent ? "Check your email" : isSignUp ? "Make it yours." : "Welcome back."}</h2>
          {sent ? <p role="status">
            Open the confirmation link sent to <strong>{email}</strong> in this browser to finish signing in.
            If you confirm on another device, sign in here with your password.
          </p> : <p>{isSignUp ? "Create your Picshow account." : "Sign in to pick up where you left off."}</p>}
        </div>
        {sent ? <>
          <button className="button button-dark auth-submit" onClick={() => switchMode(false)}>Back to sign in</button>
          <p className="auth-switch">Wrong address? <button onClick={() => switchMode(true)}>Change email</button></p>
        </> : <>
          {error && <p role="alert" className="form-message form-error">{error}</p>}
          <a className="google-signin" href={admin ? "/api/auth/google?next=admin" : "/api/auth/google"}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84A11 11 0 0 0 12 23Z"/>
              <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.16a11 11 0 0 0 0 9.9Z"/>
              <path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.84 6.05l3.68 2.84C6.71 7.29 9.14 5.36 12 5.36Z"/>
            </svg>
            Continue with Google
          </a>
          <div className="auth-divider">or use email</div>
          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignUp && <label>Your name
              <input autoComplete="name" maxLength={80} onChange={e => setName(e.target.value)}
                placeholder="Alex Morgan" required value={name} />
            </label>}
            <label>Email address
              <span className="input-wrap">
                <AtSign aria-hidden="true" size={17} />
                <input autoComplete="email" onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                  required type="email" value={email} />
              </span>
            </label>
            <label>Password
              <span className="input-wrap">
                <LockKeyhole aria-hidden="true" size={17} />
                <input autoComplete={isSignUp ? "new-password" : "current-password"} minLength={isSignUp ? 8 : 1}
                  onChange={e => setPassword(e.target.value)} placeholder={isSignUp ? "At least 8 characters" : "Your password"}
                  required type="password" value={password} />
              </span>
            </label>
            <button className="button button-dark auth-submit" disabled={busy}>
              {busy ? "One moment…" : isSignUp ? "Create your account" : "Sign in"}
            </button>
          </form>
          <p className="auth-switch">
            {isSignUp ? "Already have an account?" : "New to Picshow?"}{" "}
            <button disabled={busy} onClick={() => switchMode(!isSignUp)}>
              {isSignUp ? "Sign in" : "Create an account"}
            </button>
          </p>
        </>}
        <button className="auth-back" onClick={dismiss} type="button">
          <ArrowLeft size={15} /> Keep exploring
        </button>
      </section>
    </div>
  );
}
