"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { useAccount, logout } from "@/lib/api";
import { initials } from "@/lib/initials";
import { PoseLibrary } from "@/components/pose-library";
import { AuthModal } from "@/components/auth-modal";

export function Profile() {
  const account = useAccount();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [login, setLogin] = useState(false);
  if (!account) return <p className="profile-status" role="status">Loading profile…</p>;
  const user = account.user;
  if (!user) return (
    <div className="profile-status">
      <h1>My profile</h1>
      <p>Sign in to view your account and saved poses.</p>
      <button className="button button-dark" onClick={() => setLogin(true)}>Sign in</button>
      {login && <AuthModal onClose={() => setLogin(false)} />}
    </div>
  );

  async function signOut() {
    setBusy(true);
    try {
      await logout();
      window.location.replace("/");
    } catch {
      setMessage("Couldn’t sign out. Check your connection and try again.");
      setBusy(false);
    }
  }

  const name = user.name || user.email?.split("@")[0] || "Picshow member";
  return (
    <>
      <section className="profile-card">
        <span className="profile-initials" aria-hidden="true">{initials(name)}</span>
        <div>
          <span className="eyebrow">My profile</span>
          <h1>{name}</h1>
          <p>{user.email}</p>
        </div>
        <button disabled={busy} onClick={signOut}><LogOut size={16} />{busy ? "Signing out…" : "Sign out"}</button>
      </section>
      {message && <p className="profile-error" role="alert">{message}</p>}
      <PoseLibrary profile signedIn view="Saved" onMessage={setMessage} />
    </>
  );
}
