import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Upload } from "./catalog";

export const bucket = "pose-library";
export const validId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export const fields = "id,title,tip,description,path,audience,tags,published,featured";

export async function fetchUploads(client: SupabaseClient, includeHidden = false) {
  const rows: Upload[] = [];
  for (;;) {
    let query = client.from("pose_uploads").select(fields)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false }).order("id")
      .range(rows.length, rows.length + 499);
    if (!includeHidden) query = query.eq("published", true);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
