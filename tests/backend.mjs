// Run after npm run build. All Supabase traffic stays on loopback.
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import sharp from "sharp";

const base = "http://127.0.0.1:3156";
const env = {
  SUPABASE_URL: "http://127.0.0.1:3157",
  SUPABASE_ANON_KEY: "sb_publishable_check_bundle_7615",
  SESSION_SECRET: "test-only-12345678901234567890123456789",
};
let emailChallenge, googleChallenge;
let builtin;
let directory = { version: 0, groups: null };
let cleanup = [];
let removed = [];
let admin = false, row, image, revoked = false;
const mock = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const url = new URL(req.url, env.SUPABASE_URL);
  const path = url.pathname;
  const user = { id: "test", email: "test@example.com", app_metadata: { posely_admin: admin }, user_metadata: { display_name: " ", full_name: "Amal Sen", name: "Amal" } };
  const session = { user, access_token: "mock-access", refresh_token: "mock-refresh", expires_in: url.searchParams.get("grant_type") === "pkce" ? 10 : 3600, token_type: "bearer" };
  const loggedIn = req.headers.authorization === "Bearer mock-access";
  function send(data, status = 200) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  }
  assert.equal(req.headers.apikey, env.SUPABASE_ANON_KEY);
  if (path === "/auth/v1/signup") {
    emailChallenge = JSON.parse(body).code_challenge;
    assert.equal(url.searchParams.get("redirect_to"), base + "/api/auth/confirm");
    return send(user);
  }
  if (path === "/auth/v1/token") {
    if (url.searchParams.get("grant_type") === "pkce") {
      const { auth_code, code_verifier } = JSON.parse(body);
      const challenge = createHash("sha256").update(code_verifier).digest("base64url");
      if (challenge !== (auth_code === "email" ? emailChallenge : googleChallenge))
        return send({ error: "Invalid code" }, 400);
    }
    return send(session);
  }
  if (path === "/auth/v1/user" && loggedIn) return send(user);
  if (path === "/auth/v1/logout" && loggedIn) {
    revoked = true;
    return send({});
  }
  if (path === "/rest/v1/pose_categories") {
    if (req.method === "GET") return send(directory);
    assert.ok(loggedIn && admin);
    assert.equal(url.searchParams.get("version"), "eq." + directory.version);
    directory = JSON.parse(body);
    return send([{ id: 1 }]);
  }
  if (path === "/rest/v1/rpc/delete_library_pose") {
    assert.ok(loggedIn && admin);
    const { pose_id, kind, expected_version } = JSON.parse(body);
    if (kind === "upload") {
      assert.equal(pose_id, row.id);
      cleanup.push({ photo_id: row.id });
      row = undefined;
    } else {
      if ((builtin?.version ?? "") !== expected_version) return send(false);
      if (builtin?.photo_id) cleanup.push({ photo_id: builtin.photo_id });
      builtin = kind === "original" ? { id: pose_id, state: "deleted" } : undefined;
    }
    return send(true);
  }
  if (path === "/rest/v1/pose_cleanup") {
    assert.ok(loggedIn && admin);
    if (req.method === "DELETE") cleanup = [];
    return send(cleanup);
  }
  if (path === "/rest/v1/builtin_catalog") {
    assert.ok(!loggedIn);
    return send(builtin ? [{ id: builtin.id, edit: builtin.state === "live" ? builtin : null }] : []);
  }
  if (path === "/rest/v1/builtin_edits") {
    assert.ok(loggedIn && admin);
    if (req.method === "GET") return send(builtin ? [builtin] : []);
    if (req.method !== "POST") assert.equal(url.searchParams.get("version"), "eq." + builtin.version);
    if (req.method === "DELETE") {
      builtin = undefined;
      return send([{ id: "easy-portrait" }]);
    }
    builtin = JSON.parse(body);
    return send([{ id: builtin.id }]);
  }
  if (path === "/rest/v1/pose_activity") {
    assert.deepEqual(JSON.parse(body), {
      event: loggedIn ? "capture" : "favorite", pose_id: "easy-portrait", user_id: loggedIn ? "test" : null,
    });
    return send(null, 201);
  }
  if (path === "/rest/v1/pose_uploads") {
    if (req.method === "GET") return send(row && (loggedIn || row.published) ? [row] : []);
    assert.ok(loggedIn && admin);
    row = { ...row, ...JSON.parse(body) };
    return send(row);
  }
  if (path.startsWith("/storage/v1/object/")) {
    if (req.method === "POST") {
      assert.ok(loggedIn && admin);
      image = body;
      return send({ Key: path });
    }
    if (req.method === "DELETE") {
      assert.ok(loggedIn && admin);
      removed = JSON.parse(body).prefixes;
      return send([]);
    }
    if (row?.published || (loggedIn && admin)) return res.end(image);
  }
  return send({ error: "Unavailable" }, 404);
});
await new Promise(resolve => mock.listen(3157, "127.0.0.1", resolve));
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3156"],
  { env: { ...process.env, ...env }, windowsHide: true, stdio: "inherit" });
let cookie = "";
async function call(path, expected, body, method = body ? "POST" : "GET", origin = base) {
  const response = await fetch(base + "/api/" + path, {
    method, headers: { "x-picshow": "1", cookie, origin,
      "x-vercel-forwarded-for": path.startsWith("admin/builtins") ? "192.0.2.2" : "192.0.2.1" },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const raw = await response.text();
  assert.equal(response.status, expected, path + " " + raw.slice(0, 150));
  const header = response.headers.get("set-cookie");
  for (const secret of [...Object.values(env), "mock-access", "mock-refresh"])
    assert.ok(!(raw + header).includes(secret));
  if (header) {
    if (!header.startsWith("picshow-session=;")) {
      assert.match(header, /HttpOnly/);
      assert.match(header, /Secure/);
    }
    cookie = header.split(";")[0];
  }
  return path.startsWith("images/") ? raw : JSON.parse(raw);
}

try {
  for (let i = 0; i < 50 && !server.exitCode; i++) {
    if (await fetch(base).catch(() => false)) break;
    await sleep(200);
  }
  assert.equal(server.exitCode, null);
  for (const path of ["/", "/contact-us", "/privacy-policy", "/terms-and-conditions", "/refund-policy"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<title>[^<]*Picshow/);
    const footer = html.match(/<footer[^>]*>[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer && !footer.includes("/admin"));
    for (const slug of ["contact-us", "privacy-policy", "terms-and-conditions", "refund-policy"])
      assert.ok(footer.includes('href="/' + slug + '"'));
    if (path !== "/") assert.ok(html.includes("mailto:arnabmajumdar399@gmail.com"));
  }
  const manifest = await (await fetch(base + "/manifest.webmanifest")).json();
  assert.equal(manifest.name, "Picshow");
  assert.equal(manifest.short_name, "Picshow");
  const credentials = { email: "test@example.com", password: "only-a-test" };
  const activity = { poseId: "easy-portrait", event: "capture", user_id: "fake" };
  await call("activity", 401, activity);
  await call("activity", 400, { ...activity, event: "invalid" });
  await call("activity", 400, { ...activity, poseId: "https://example.org" });
  await call("activity", 201, { ...activity, event: "favorite" });
  await call("admin/poses", 403);
  await call("auth/login", 403, credentials, "POST", "https://example.org");
  const follow = async (path, cookies = "") => {
    const response = await fetch(base + "/api/auth/" + path, {
      redirect: "manual", headers: { cookie: cookies },
    });
    assert.equal(response.status, 303);
    const values = response.headers.getSetCookie();
    const session = values.find(value => value.startsWith("picshow-session="));
    if (session) {
      assert.match(session, /HttpOnly/);
      assert.match(session, /Secure/);
      assert.doesNotMatch(session, /mock-access|mock-refresh/);
      cookie = session.split(";")[0];
    }
    return { location: response.headers.get("location"), values };
  };
  assert.ok((await call("auth/register", 200, credentials)).confirmationSent);
  assert.ok(emailChallenge);
  const emailCookie = cookie;
  assert.match(emailCookie, /picshow-email=/);
  assert.equal((await follow("confirm?code=email")).location, "/?auth=email");
  assert.equal((await follow("confirm?code=email", emailCookie)).location, "/");
  assert.ok(cookie.startsWith("picshow-session="));
  const google = await follow("google?next=admin");
  const authorize = new URL(google.location);
  assert.equal(authorize.searchParams.get("provider"), "google");
  assert.equal(authorize.searchParams.get("redirect_to"), base + "/api/auth/callback");
  googleChallenge = authorize.searchParams.get("code_challenge");
  assert.ok(googleChallenge);
  const verifier = google.values.find(value => value.includes("picshow-google="));
  assert.match(verifier, /HttpOnly/);
  assert.equal((await follow("callback?error=access_denied")).location, "/?auth=google");
  assert.equal((await follow("callback?code=google", emailCookie)).location, "/?auth=google");
  assert.equal((await follow("callback?code=google&next=https://example.com", verifier.split(";")[0])).location, "/admin");
  assert.equal((await follow("callback?code=google")).location, "/?auth=google");
  const initialCookie = cookie;
  const googleProfile = (await call("auth/session", 200)).user;
  assert.equal(googleProfile.admin, false);
  assert.equal(googleProfile.name, "Amal Sen");
  await call("activity", 201, activity);
  assert.notEqual(cookie, initialCookie);
  await call("admin/poses", 403, {});
  await call("admin/builtins", 403);
  await call("admin/builtins", 403, {});
  await call("categories", 403, { action: "add" });
  await call("admin/delete-pose", 403, { confirm: "delete" }, "DELETE");
  admin = true;
  await call("auth/login", 200, credentials);
  assert.ok(cookie.startsWith("picshow-session="));
  const currentCookie = cookie;
  cookie = cookie.replace("picshow-session=", "posely-session=");
  assert.ok((await call("auth/session", 200)).user.admin);
  cookie = currentCookie;
  const start = await call("categories", 200);
  const change = (action, parent, name, id, expected = 200) =>
    call("categories", expected, { version: directory.version, action, parent, name, id });
  const next = await change("add", null, "Events");
  assert.equal(next.groups.length, start.groups.length + 1);
  const groupId = next.groups.at(-1).id;
  await change("add", null, "events", null, 400);
  await change("rename", null, "Concerts", groupId);
  await change("add", groupId, "Dancing");
  const child = directory.groups.at(-1).children.at(-1);
  await change("rename", groupId, "Dance", child.id);
  assert.equal(directory.groups.at(-1).children.at(-1).id, child.id);
  const form = new FormData();
  form.set("title", "Test");
  form.set("tip", "Look left");
  form.set("description", "silver necklace");
  form.set("path", "Couples/Selfies");
  form.set("photo", new Blob(["invalid"], { type: "image/webp" }), "bad.webp");
  await call("admin/poses", 400, form);
  const pixels = await sharp({ create: { width: 32, height: 32, channels: 3, background: "red" } }).webp().toBuffer();
  form.set("photo", new Blob([pixels], { type: "image/webp" }), "ok.webp");
  const { id } = await call("admin/poses", 201, form);
  assert.equal((await call("poses", 200))[0].id, id);
  assert.equal((await call("poses", 200))[0].description, "silver necklace");
  await call("admin/poses/" + id, 400, { description: "x".repeat(501) }, "PATCH");
  await call("admin/poses/" + id, 200, { description: "bracelet" }, "PATCH");
  assert.equal((await call("poses", 200))[0].description, "bracelet");
  await call("images/" + id, 200);
  await call("images/" + id + "?thumb=1", 200);
  await call("admin/poses/" + id, 400, { audience: "unknown" }, "PATCH");
  const dynamic = groupId + "/" + child.id;
  await call("admin/poses/" + id, 200, { audience: "Male", path: dynamic }, "PATCH");
  assert.equal((await call("poses", 200))[0].audience, "Male");
  await change("delete", groupId, "", child.id);
  await change("delete", null, "", groupId);
  assert.equal((await call("poses", 200))[0].id, id);
  await call("admin/poses/" + id, 400, { path: dynamic }, "PATCH");
  await call("admin/poses/" + id, 400, { title: "Invalid" }, "PATCH");
  await call("admin/poses/" + id, 200, { published: false }, "PATCH");
  await call("images/" + id, 200);
  assert.deepEqual(await call("admin/builtins", 200), []);
  form.set("id", "missing");
  form.set("version", "");
  form.set("state", "live");
  form.set("paths", "Solo/Men");
  form.set("audience", "Both");
  await call("admin/builtins", 400, form);
  form.set("id", "easy-portrait");
  const changed = await call("admin/builtins", 200, form);
  assert.ok(changed.edit.photo_id);
  assert.equal((await call("builtins", 200))[0].edit.title, "Test");
  await call("admin/builtins", 409, form);
  form.delete("photo");
  for (const state of ["hidden", "trash", "live"]) {
    form.set("version", builtin.version);
    form.set("state", state);
    const saved = await call("admin/builtins", 200, form);
    assert.equal(saved.edit.photo_id, changed.edit.photo_id);
    assert.equal((await call("builtins", 200))[0].edit === null, state !== "live");
  }
  form.set("version", builtin.version);
  form.set("reset", "yes");
  assert.equal((await call("admin/builtins", 200, form)).edit, null);
  assert.deepEqual(await call("builtins", 200), []);
  form.delete("reset");
  form.set("id", "new");
  form.set("version", "");
  for (const field of ["photo", "outline", "cutout"]) {
    form.set(field, new Blob([pixels], { type: "image/webp" }), field + ".webp");
  }
  await call("admin/builtins", 400, form);
  const guide = { ratio: 1, box: { x: 0, y: 0, w: 1, h: 1 } };
  form.set("guide", JSON.stringify(guide));
  const added = await call("admin/builtins", 200, form);
  assert.match(added.edit.id, /^library-/);
  assert.deepEqual((await call("builtins", 200))[0].edit.guide, guide);
  await call("images/" + added.edit.photo_id + "-outline", 200);
  await call("images/" + added.edit.photo_id + "-cutout", 200);
  assert.equal(added.edit.audience, "Both");
  const purge = (id, version, expected = 200) =>
    call("admin/delete-pose", expected, { id, version, confirm: "delete" }, "DELETE");
  await call("admin/delete-pose", 400, { id }, "DELETE");
  await purge(added.edit.id, "stale", 409);
  await purge(added.edit.id, added.edit.version);
  assert.ok(removed.includes(added.edit.photo_id + "-cutout.webp"));
  assert.ok(removed.includes(added.edit.photo_id + "-outline.webp"));
  await purge(id);
  assert.ok(removed.includes(id + ".webp"));
  await purge("easy-portrait", "");
  assert.deepEqual(await call("builtins", 200), [{ id: "easy-portrait", edit: null }]);
  form.set("id", "easy-portrait");
  await call("admin/builtins", 410, form);
  await call("auth/logout", 200, {});
  assert.ok(revoked);
  assert.deepEqual(await call("poses", 200), []);
  await call("images/" + id, 404);
  await call("admin/poses", 403);
  console.log("Backend checks passed");
} finally {
  server.kill();
  mock.close();
  mock.closeAllConnections();
}
