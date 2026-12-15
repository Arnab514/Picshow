"use client";

import { useEffect, useState } from "react";

type Account = { id: string; email?: string; name: string; admin: boolean };
type State = { configured: boolean; user: Account | null };

export async function api<T>(path: string, method = "GET", payload?: FormData | object): Promise<T> {
  const multipart = payload instanceof FormData;
  const response = await fetch("/api/" + path, {
    method, cache: "no-store",
    headers: { "x-picshow": "1", ...(multipart || !payload ? {} : { "Content-Type": "application/json" }) },
    body: multipart ? payload : JSON.stringify(payload),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || "Request failed. Please try again.");
  return result;
}

export function accountChanged() {
  window.dispatchEvent(new Event("picshow-account"));
}

export async function logout() {
  await api("auth/logout", "POST", {});
  accountChanged();
}

export function useAccount() {
  const [state, setState] = useState<State>();
  useEffect(() => {
    let version = 0;
    function load() {
      const current = ++version;
      api<State>("auth/session").then(value => {
        if (current === version) setState(value);
      }).catch(() => {
        if (current === version) setState({ configured: true, user: null });
      });
    }
    load();
    window.addEventListener("picshow-account", load);
    window.addEventListener("focus", load);
    return () => {
      version++;
      window.removeEventListener("picshow-account", load);
      window.removeEventListener("focus", load);
    };
  }, []);
  return state;
}
