import {
  backend, clearSession, configured, failure, guard, identity, json, profile, saveSession,
} from "@/lib/supabase";

type Context = RouteContext<"/api/auth/[action]">;

export async function GET(request: Request, { params }: Context) {
  if ((await params).action !== "session") return failure("Unknown action", 404);
  const current = await identity();
  return json({ configured: configured(), user: current ? profile(current.user) : null });
}

export async function POST(request: Request, { params }: Context) {
  const denied = guard(request);
  if (denied) return denied;
  const { action } = await params;
  const { auth } = backend();
  if (action === "logout") {
    try {
      const current = await identity();
      if (current) await auth.admin.signOut(current.access, "local");
    } finally {
      await clearSession();
    }
    return json({ user: null });
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!email || email.length > 320) return failure("Enter a valid email.");
  const { password, name, code } = body;
  if (action !== "verify" && (typeof password !== "string" || !password || password.length > 1024))
    return failure("Enter a valid password.");
  if (action === "verify" && (typeof code !== "string" || !/^\d{6,10}$/.test(code)))
    return failure("Enter the code from your email.");
  if (!["login", "register", "verify"].includes(action)) return failure("Unknown action", 404);

  const { data, error } = action === "verify"
    ? await auth.verifyOtp({ email, token: code, type: "email" })
    : action === "register"
      ? await auth.signUp({ email, password, options: {
          data: { display_name: typeof name === "string" ? name.trim().slice(0, 80) : "" },
        } })
      : await auth.signInWithPassword({ email, password });

  if (error?.status === 429) return failure("Please wait before trying again.", 429);
  if (error) return failure(action === "verify" ? "Invalid or expired code." :
    action === "login" ? "Check your email, password and confirmation status." :
    "Could not register. Check your details and password.");
  if (!data.session) return json({ verify: true });
  await saveSession(data.session);
  return json({ user: profile(data.session.user) });
}
