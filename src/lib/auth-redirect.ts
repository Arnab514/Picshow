import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { configured, saveSession } from "./supabase";

type Flow = "google" | "email";
const secure = process.env.NODE_ENV === "production";

function origin(request: Request) {
  const host = request.headers.get("host") ?? "";
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return "http://" + host;
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin;
  if (productionHost) return new URL("https://" + productionHost).origin;
  throw new Error("Set APP_URL to Picshow's public origin.");
}

function redirect(location: string) {
  return new Response(null, { status: 303, headers: {
    Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
  } });
}

// Only the PKCE verifier crosses requests. Supabase session data stays in memory
// until saveSession writes the app's encrypted cookie.
async function flowClient(request: Request, flow: Flow) {
  const jar = await cookies();
  const cookieName = (secure ? "__Host-" : "") + "picshow-" + flow;
  const storageKey = "picshow-" + flow;
  const verifierKey = storageKey + "-code-verifier";
  const previousName = (secure ? "__Host-" : "") + "posely-" + flow;
  const pending = jar.get(cookieName)?.value ?? jar.get(previousName)?.value;
  const values = new Map<string, string>();
  if (pending) values.set(verifierKey, pending.slice(1));
  const { auth } = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: {
      storageKey, flowType: "pkce", autoRefreshToken: false, detectSessionInUrl: false,
      persistSession: true,
      storage: {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => { values.set(key, value); },
        removeItem: key => { values.delete(key); },
      },
    },
  });
  return {
    auth,
    callback: origin(request) + (flow === "google" ? "/api/auth/callback" : "/api/auth/confirm"),
    destination: pending?.startsWith("1") ? "/admin" : "/",
    remember(admin: boolean) {
      const verifier = values.get(verifierKey);
      if (!verifier) throw new Error("Missing PKCE verifier");
      jar.set(cookieName, (admin ? "1" : "0") + verifier, {
        httpOnly: true, sameSite: "lax", secure, path: "/",
        maxAge: flow === "google" ? 600 : 86400,
      });
    },
    clear() {
      for (const name of [cookieName, previousName]) {
        if (jar.has(name)) jar.set(name, "", { httpOnly: true, secure, path: "/", maxAge: 0 });
      }
    },
  };
}

export async function register(request: Request, email: string, password: string, name: string, admin: boolean) {
  const client = await flowClient(request, "email");
  const result = await client.auth.signUp({
    email, password, options: { emailRedirectTo: client.callback, data: { display_name: name } },
  });
  if (!result.error && !result.data.session) client.remember(admin);
  return result;
}

export async function startGoogle(request: Request) {
  const admin = new URL(request.url).searchParams.get("next") === "admin";
  const fallback = (admin ? "/admin" : "/") + "?auth=google";
  if (!configured() || request.headers.get("sec-fetch-site") === "cross-site") return redirect(fallback);
  const client = await flowClient(request, "google");
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google", options: { redirectTo: client.callback, skipBrowserRedirect: true },
  });
  if (error || !data.url) return redirect(fallback);
  client.remember(admin);
  return redirect(data.url);
}

export async function finishSignIn(request: Request, flow: Flow) {
  if (!configured()) return redirect("/?auth=" + flow);
  const client = await flowClient(request, flow);
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const failure = client.destination + "?auth=" + flow;
  if (!code || params.has("error")) return redirect(failure);
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.session) return redirect(failure);
  await saveSession(data.session);
  client.clear();
  return redirect(client.destination);
}
