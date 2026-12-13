import { connection } from "next/server";
import { backend, configured, failure, json } from "@/lib/supabase";

export async function GET() {
  await connection();
  if (!configured()) return json([]);
  const { data, error } = await backend().from("builtin_catalog").select("id,edit");
  if (error?.code === "PGRST205") return json([]); // Before migration.
  if (error) return failure("Cannot load library changes.", 503);
  return json(data);
}
