import { parseSuggestions, type Suggestion } from "./ai-suggest";

/** How long a guess for a receipt line is kept. A product name does not change. */
export const SUGGEST_CACHE_MS = 90 * 24 * 3_600_000;

const keyOf = (text: string) => `pantry-suggest:v1:${text}`.slice(0, 300);

type Item = { text: string; name: string; category: string; place: string };
const toItem = (s: Suggestion): Item => ({
  text: s.text,
  name: s.name,
  category: s.category,
  place: s.kind ?? "",
});

export type SuggestDeps = {
  /** The cached raw items for these keys (see `keyOf`), or an empty map. */
  get: (keys: string[]) => Promise<Map<string, unknown>>;
  put: (entries: { key: string; value: Item }[]) => Promise<void>;
  /** Asks the AI about the lines that were not cached; returns its reply text. May throw. */
  ask: (texts: string[]) => Promise<string>;
  parse: (reply: string, asked: string[]) => Suggestion[];
};

/**
 * Receipt lines already answered before come from the cache; only the others are sent to the AI. `sent` is how many
 * lines really left (0 when everything was cached), so the "lines sent" counter stays honest.
 */
export async function suggestWithCache(
  texts: string[],
  deps: SuggestDeps,
): Promise<{ suggestions: Suggestion[]; sent: number }> {
  const cached = await deps.get(texts.map(keyOf));
  const known: Suggestion[] = [];
  const misses: string[] = [];
  for (const t of texts) {
    const raw = cached.get(keyOf(t));
    const ok = raw && typeof raw === "object" ? parseSuggestions({ items: [raw] }, [t]) : [];
    if (ok.length) known.push(...ok);
    else misses.push(t);
  }
  if (!misses.length) return { suggestions: known, sent: 0 };
  const fresh = deps.parse(await deps.ask(misses), misses);
  await deps.put(fresh.map((s) => ({ key: keyOf(s.text), value: toItem(s) })));
  return { suggestions: [...known, ...fresh], sent: misses.length };
}
