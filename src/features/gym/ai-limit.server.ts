import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** The kinds of AI call that have their own daily limit (see migration 0020). */
export type AiKind = "gym_chat" | "cook_chat" | "plan" | "receipt";

export const LIMIT_MESSAGE = "You've reached today's AI limit. It resets at midnight (UTC).";

/**
 * Counts one AI call for the signed-in person and says whether it is allowed today. Before migration 0020 is run
 * (no use_ai function), every call is allowed, so the app keeps working.
 */
export async function allowAi(supabase: SupabaseClient<Database>, kind: AiKind): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("use_ai", { p_kind: kind });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}
