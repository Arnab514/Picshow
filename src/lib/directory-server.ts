import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaults, type Directory } from "./categories";

export async function readDirectory(client: SupabaseClient): Promise<Directory | null> {
  const { data, error } = await client.from("pose_categories").select("groups,version").eq("id", 1).single();
  if (error || !data) return null;
  return { groups: data.groups ?? defaults, version: data.version };
}
