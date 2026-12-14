import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FoodRow, FoodSlot, Macros } from "./log";
import { DAYS_BACK } from "./log";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** My food log for the last two weeks (row-level security keeps it to my own rows), oldest first. */
export const foodLogQuery = queryOptions({
  queryKey: ["food", "log"],
  queryFn: async (): Promise<FoodRow[]> => {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - DAYS_BACK);
    return (
      check(
        await supabase
          .from("food_log")
          .select("*")
          .gte("eaten_at", since.toISOString())
          .order("eaten_at"),
      ) ?? []
    );
  },
});

export type FoodInput = {
  slot: FoodSlot;
  source: "recipe" | "restaurant" | "barcode" | "plan";
  title: string;
  eaten_at: string;
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  recipe_id?: string | null;
  plan_id?: string | null;
  barcode?: string | null;
  grams?: number | null;
  portions?: number | null;
};

const r1 = (v: number | null | undefined) => (v == null ? null : Math.round(v * 10) / 10);

export const food = {
  async add(input: FoodInput): Promise<void> {
    check(
      await supabase.from("food_log").insert({
        ...input,
        title: input.title.trim().slice(0, 200),
        kcal: Math.round(input.kcal),
        protein_g: r1(input.protein_g),
        carbs_g: r1(input.carbs_g),
        fat_g: r1(input.fat_g),
      }),
    );
  },
  async remove(id: string): Promise<void> {
    check(await supabase.from("food_log").delete().eq("id", id));
  },
  /** Saves daily targets on my profile; null clears them (the app then suggests numbers again). */
  async saveTargets(userId: string, t: Macros | null): Promise<void> {
    check(
      await supabase
        .from("profiles")
        .update({
          kcal_target: t?.kcal ?? null,
          protein_target_g: t?.protein_g ?? null,
          carbs_target_g: t?.carbs_g ?? null,
          fat_target_g: t?.fat_g ?? null,
        })
        .eq("id", userId),
    );
  },
};

/** Refreshes the food log, the cooked list and the profile (targets) after a change. */
export function useInvalidateFood() {
  const qc = useQueryClient();
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["food"] }),
      qc.invalidateQueries({ queryKey: ["cook"] }),
      qc.invalidateQueries({ queryKey: ["pantry"] }),
      qc.invalidateQueries({ queryKey: ["gym", "profile"] }),
    ]);
  };
}
