// Server-only. A small cache of AI answers in the `ai_cache` table (migration 0015), private to each person.
// A cache must never break the feature it speeds up: when the table is missing (migration not run) or the database
// says no, every function here quietly does nothing and the caller asks the AI as before.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";

type Db = SupabaseClient<Database>;

const MAX_KEY = 300;
const clip = (key: string) => key.slice(0, MAX_KEY);

/** The cached values for these keys that are younger than `ttlMs`, by (clipped) key. */
export async function cacheGet(
  supabase: Db,
  userId: string,
  keys: readonly string[],
  ttlMs: number,
): Promise<Map<string, Json>> {
  const out = new Map<string, Json>();
  if (!keys.length) return out;
  try {
    const since = new Date(Date.now() - ttlMs).toISOString();
    const { data, error } = await supabase
      .from("ai_cache")
      .select("key, value")
      .eq("user_id", userId)
      .in("key", keys.map(clip))
      .gte("created_at", since);
    if (error) {
      console.warn("AI cache read failed:", error.message);
      return out;
    }
    for (const row of data ?? []) out.set(row.key, row.value);
  } catch (e) {
    console.warn("AI cache read failed:", e);
  }
  return out;
}

/** Stores values (replacing older ones with the same key). */
export async function cachePut(
  supabase: Db,
  userId: string,
  entries: readonly { key: string; value: Json }[],
): Promise<void> {
  if (!entries.length) return;
  try {
    const now = new Date().toISOString();
    const { error } = await supabase.from("ai_cache").upsert(
      entries.map((e) => ({ user_id: userId, key: clip(e.key), value: e.value, created_at: now })),
      { onConflict: "user_id,key" },
    );
    if (error) console.warn("AI cache write failed:", error.message);
  } catch (e) {
    console.warn("AI cache write failed:", e);
  }
}

export { clip as cacheKey };
