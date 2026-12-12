import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { findRecipePhoto } from "./photo.functions";
import type { Recipe } from "./data";

const PER_VISIT = 12;

/**
 * Finds a photo for recipes that have none yet, one at a time, a few per visit (Unsplash has a request limit). The link is
 * saved with the recipe, so each recipe is looked up once. A missing key or a refusal stops the run quietly.
 */
export function usePhotoFill(recipes: readonly Recipe[] | undefined) {
  const qc = useQueryClient();
  const tried = useRef(new Set<string>());
  const running = useRef(false);

  useEffect(() => {
    if (!recipes || running.current) return;
    const todo = recipes.filter((r) => r.image_url == null && !tried.current.has(r.id)).slice(0, PER_VISIT);
    if (!todo.length) return;
    running.current = true;
    let cancelled = false;
    (async () => {
      for (const r of todo) {
        if (cancelled) break;
        tried.current.add(r.id);
        try {
          const answer = await findRecipePhoto({ data: { title: r.title } });
          if (answer.status === "off" || answer.status === "later") break;
          const fields = answer.status === "found" ? { image_url: answer.photo.url, image_credit: answer.photo.credit, image_link: answer.photo.link } : { image_url: "" };
          const { error } = await supabase.from("recipes").update(fields).eq("id", r.id);
          if (error) break;
        } catch {
          break;
        }
      }
      running.current = false;
      if (!cancelled) await qc.invalidateQueries({ queryKey: ["cook", "recipes"] });
    })();
    return () => {
      cancelled = true;
      running.current = false;
    };
  }, [recipes, qc]);
}
