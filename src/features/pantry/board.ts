/** Helpers for the Pantry board: places with their food, and how long food keeps. Pure. */
import { daysUntil } from "./items";
import type { PantryItem, PantryLocation } from "./model";

export type Place = PantryLocation & { items: PantryItem[]; soon: number };

export const isFridge = (p: Pick<PantryLocation, "name" | "kind">) =>
  p.kind === "fridge" || /fridge|kühl/i.test(p.name);
export const isFreezer = (p: Pick<PantryLocation, "name" | "kind">) =>
  p.kind === "freezer" || /freez|tiefk/i.test(p.name);
const today = () => new Date();

/** Top-level places with their items (shelves included), food that goes off first. */
export function placesWithItems(
  locations: readonly PantryLocation[],
  items: readonly PantryItem[],
): Place[] {
  const rootOf = new Map<string, string>();
  for (const l of locations) rootOf.set(l.id, l.parent_id ?? l.id);
  return locations
    .filter((l) => !l.parent_id)
    .map((l) => {
      const own = items
        .filter((i) => i.quantity > 0 && i.location_id && rootOf.get(i.location_id) === l.id)
        .sort(
          (a, b) =>
            (a.expires_on ?? "9").localeCompare(b.expires_on ?? "9") ||
            a.name.localeCompare(b.name),
        );
      const soon = own.filter((i) => i.expires_on && daysUntil(i.expires_on, today()) <= 3).length;
      return { ...l, items: own, soon };
    });
}

/** "tomorrow", "2 days", "today", "expired", or "" for food without a date. */
export function leftText(expiresOn: string | null): string {
  if (!expiresOn) return "";
  const n = daysUntil(expiresOn, today());
  return n < 0 ? "expired" : n === 0 ? "today" : n === 1 ? "tomorrow" : `${n} days`;
}
