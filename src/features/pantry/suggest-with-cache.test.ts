import { describe, expect, it, vi } from "vitest";
import { parseSuggestions } from "./ai-suggest";
import { suggestWithCache, type SuggestDeps } from "./suggest-with-cache";

const reply = (...texts: string[]) =>
  JSON.stringify({
    items: texts.map((t) => ({
      text: t,
      name: `Name of ${t}`,
      category: "dairy",
      place: "fridge",
    })),
  });

function deps(store = new Map<string, unknown>(), answer = (t: string[]) => reply(...t)) {
  const ask = vi.fn(async (t: string[]) => answer(t));
  const d: SuggestDeps = {
    get: async (keys) => new Map(keys.filter((k) => store.has(k)).map((k) => [k, store.get(k)])),
    put: async (entries) => void entries.forEach((e) => store.set(e.key, e.value)),
    ask,
    parse: (r, asked) => parseSuggestions(JSON.parse(r), asked),
  };
  return { d, ask, store };
}

describe("suggestWithCache", () => {
  it("asks the AI for everything the first time and keeps the answers", async () => {
    const { d, ask, store } = deps();
    const r = await suggestWithCache(["MILCH", "JOGHURT"], d);
    expect(ask).toHaveBeenCalledWith(["MILCH", "JOGHURT"]);
    expect(r.sent).toBe(2);
    expect(r.suggestions.map((s) => s.text)).toEqual(["MILCH", "JOGHURT"]);
    expect(store.size).toBe(2);
  });

  it("asks only for the lines it has not seen, and says so in `sent`", async () => {
    const { d, ask } = deps();
    await suggestWithCache(["MILCH"], d);
    ask.mockClear();
    const r = await suggestWithCache(["MILCH", "BUTTER"], d);
    expect(ask).toHaveBeenCalledWith(["BUTTER"]);
    expect(r.sent).toBe(1);
    expect(r.suggestions.map((s) => s.text).sort()).toEqual(["BUTTER", "MILCH"]);
  });

  it("does not call the AI at all when every line is cached", async () => {
    const { d, ask } = deps();
    await suggestWithCache(["MILCH"], d);
    ask.mockClear();
    const r = await suggestWithCache(["MILCH"], d);
    expect(ask).not.toHaveBeenCalled();
    expect(r).toMatchObject({
      sent: 0,
      suggestions: [{ text: "MILCH", name: "Name of MILCH", category: "dairy", kind: "fridge" }],
    });
  });

  it("ignores a damaged cache entry and asks again", async () => {
    const store = new Map<string, unknown>([
      ["pantry-suggest:v1:MILCH", { text: "MILCH", name: "", category: 5 }],
    ]);
    const { d, ask } = deps(store);
    const r = await suggestWithCache(["MILCH"], d);
    expect(ask).toHaveBeenCalledWith(["MILCH"]);
    expect(r.sent).toBe(1);
  });

  it("does not cache anything when the answer cannot be used", async () => {
    const { d, store } = deps(new Map(), () => "not json");
    await expect(suggestWithCache(["MILCH"], d)).rejects.toThrow();
    expect(store.size).toBe(0);
  });
});
