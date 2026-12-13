import { connection } from "next/server";
import { adminClient, backend, configured, failure, guard, json } from "@/lib/supabase";
import { readDirectory } from "@/lib/directory-server";
import { defaults, type Group, type Label } from "@/lib/categories";

const setup = "Run supabase/library-management.sql and check your connection.";

export async function GET() {
  await connection();
  if (!configured()) return json({ groups: defaults, version: 0 });
  const directory = await readDirectory(backend());
  return directory ? json(directory) : failure(setup, 503);
}

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  const client = await adminClient();
  if (!client) return failure("Admin access required.", 403);
  const body = await request.json().catch(() => null);
  const current = await readDirectory(client);
  if (!current) return failure(setup, 503);
  const conflict = "Categories changed elsewhere. Refresh before continuing.";
  if (!body || current.version !== body.version) return failure(conflict, 409);
  const { parent, action, id } = body;
  const list: Label[] | undefined = parent === null ? current.groups :
    current.groups.find(c => c.id === parent)?.children;
  if (!list) return failure("Unknown category.");
  const index = list.findIndex(n => n.id === id);
  if (action !== "add" && index < 0) return failure("Unknown selection.");
  if (action === "delete") {
    list.splice(index, 1);
  } else if (action === "up" || action === "down") {
    const next = index + (action === "up" ? -1 : 1);
    if (!list[next]) return failure("Cannot move further.");
    [list[index], list[next]] = [list[next], list[index]];
  } else if (action === "add" || action === "rename") {
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    if (!name || name.length > 48 || name.includes("/")) return failure("Use 1 to 48 characters without a slash.");
    if (list.some(n => (action === "add" || n.id !== id) && n.name.toLowerCase() === name.toLowerCase()))
      return failure("This name is already in use.");
    if (action === "rename") list[index].name = name;
    else if (parent === null) {
      const group: Group = { id: crypto.randomUUID(), name, children: [{ id: crypto.randomUUID(), name: "General" }] };
      current.groups.push(group);
    } else list.push({ id: crypto.randomUUID(), name });
  } else return failure("Invalid category change.");
  const next = { groups: current.groups, version: current.version + 1 };
  const result = await client.from("pose_categories").update(next).eq("id", 1)
    .eq("version", current.version).select("id");
  if (result.error) return failure(setup, 503);
  if (!result.data.length) return failure(conflict, 409);
  return json(next);
}
