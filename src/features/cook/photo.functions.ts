import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { searchUnsplash } from "./photo.server";
import type { Photo } from "./photo";

export type PhotoAnswer = { status: "found"; photo: Photo } | { status: "none" } | { status: "off" } | { status: "later" };

/**
 * Finds a photo for a recipe title. The Unsplash key (UNSPLASH_ACCESS_KEY) lives only on the server. "off" = no key set,
 * "later" = Unsplash refused for now (limit or outage): the page tries again another time.
 */
export const findRecipePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { title: string }) => ({ title: String(d?.title ?? "").slice(0, 120) }))
  .handler(async ({ data }): Promise<PhotoAnswer> => {
    const key = process.env["UNSPLASH_ACCESS_KEY"];
    if (!key) return { status: "off" };
    try {
      const photo = await searchUnsplash(data.title, key);
      return photo ? { status: "found", photo } : { status: "none" };
    } catch (e) {
      console.error(e);
      return { status: "later" };
    }
  });
