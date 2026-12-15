import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createClient, type Session, type User } from "@supabase/supabase-js";

const cookie = "picshow-session";
const previousCookie = "posely-session";
const maxAge = 30 * 86400;

export function configured() {
  const value = process.env.SUPABASE_ANON_KEY ?? "";
  let publishable = value.startsWith("sb_publishable_");
  if (value.startsWith("eyJ")) {
    try {
      const claims = JSON.parse(Buffer.from(value.split(".")[1], "base64url").toString());
      publishable = claims.role === "anon";
    } catch {
      return false;
    }
  }
  return Boolean(process.env.SUPABASE_URL && publishable &&
    (process.env.SESSION_SECRET?.length ?? 0) >= 32);
}

// A fresh client per operation prevents auth state crossing requests.
export function backend(token?: string) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(token ? { accessToken: async () => token } : {}),
  });
}

function key() {
  return createHash("sha256").update(process.env.SESSION_SECRET!).digest();
}

type Tokens = { access: string; refresh: string; expires: number; until: number };

export async function saveSession(session: Session, until = Date.now() + maxAge * 1000) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const payload: Tokens = {
    access: session.access_token, refresh: session.refresh_token,
    expires: session.expires_at ?? 0, until,
  };
  const body = Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
  if (value.length > 3900) throw new Error("Session too large");
  const jar = await cookies();
  if (jar.has(previousCookie)) jar.delete(previousCookie);
  jar.set(cookie, value, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", expires: new Date(until),
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(cookie);
  if (jar.has(previousCookie)) jar.delete(previousCookie);
}

async function tokens(): Promise<Tokens | null> {
  const jar = await cookies();
  const value = jar.get(cookie)?.value ?? jar.get(previousCookie)?.value;
  if (!value || !configured()) return null;
  try {
    const raw = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const data = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    const session: Tokens = JSON.parse(data.toString());
    return session.until > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export async function identity() {
  const session = await tokens();
  if (!session) return null;
  const { auth } = backend();
  if (session.expires <= Date.now() / 1000 + 45) {
    const { data, error } = await auth.refreshSession({ refresh_token: session.refresh });
    if (error || !data.session) return null;
    await saveSession(data.session, session.until);
    return { user: data.session.user, access: data.session.access_token };
  }
  const { data, error } = await auth.getUser(session.access);
  return error || !data.user ? null : { user: data.user, access: session.access };
}

export function profile(user: User) {
  return {
    id: user.id, email: user.email, admin: user.app_metadata.posely_admin === true,
    name: [user.user_metadata.display_name, user.user_metadata.full_name, user.user_metadata.name]
      .find(value => typeof value === "string" && value.trim())?.trim().slice(0, 80) ?? "",
  };
}

export async function adminClient() {
  const current = await identity();
  if (!current || !profile(current.user).admin) return null;
  return backend(current.access);
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function failure(error: string, status = 400) {
  return json({ error }, status);
}

// Best-effort per-instance throttle. Use the deployment firewall for shared limits.
const attempts = new Map<string, { count: number; reset: number }>();
export function guard(request: Request, maxBytes = 8192, scope: "default" | "activity" = "default") {
  const origin = request.headers.get("origin");
  if (request.headers.get("x-picshow") !== "1" ||
      (origin && (!URL.canParse(origin) ? null : new URL(origin).host) !== request.headers.get("host")) ||
      request.headers.get("sec-fetch-site") === "cross-site") return failure("Forbidden", 403);
  const size = Number(request.headers.get("content-length") ?? -1);
  if (size < 0 || size > maxBytes) return failure("Invalid request size", 413);
  if (!configured()) return failure("Server configuration is incomplete.", 503);
  const ip = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local";
  const now = Date.now();
  if (attempts.size >= 5000) {
    for (const [key, value] of attempts) if (value.reset <= now) attempts.delete(key);
  }
  const key = scope + ":" + ip;
  let entry = attempts.get(key);
  if (!entry || entry.reset <= now) {
    entry = { count: 0, reset: now + 60000 };
    if (attempts.size < 5000) attempts.set(key, entry);
  }
  if (++entry.count > (scope === "activity" ? 120 : 30)) return failure("Too many requests. Try again in a minute.", 429);
}
