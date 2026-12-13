import { connection } from "next/server";
import { backend, configured, failure, json } from "@/lib/supabase";
import { fetchUploads } from "@/lib/uploads";

export async function GET() {
  await connection();
  if (!configured()) return json([]);
  try {
    return json(await fetchUploads(backend()));
  } catch {
    return failure("Could not load published poses.", 503);
  }
}
