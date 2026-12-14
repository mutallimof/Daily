import type { Unit } from "./model";

/** A product from Open Food Facts, turned into what the add form needs. */
export type ScannedProduct = {
  code: string;
  name: string;
  quantity: number;
  unit: Unit;
  category: string;
  /** Nutrition per 100 g (or 100 ml) when Open Food Facts has at least the energy. Used by the food log. */
  per100?: Per100;
};

export type Per100 = {
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Energy and macros per 100 g from Open Food Facts "nutriments"; kJ is turned into kcal when kcal is missing. */
export function parseNutriments(raw: unknown): Per100 | null {
  if (!raw || typeof raw !== "object") return null;
  const n = raw as Record<string, unknown>;
  const kj = num(n["energy-kj_100g"]) ?? num(n["energy_100g"]);
  const kcal = num(n["energy-kcal_100g"]) ?? (kj === null ? null : kj / 4.184);
  if (kcal === null || kcal > 1000) return null;
  return {
    kcal: Math.round(kcal * 10) / 10,
    protein_g: num(n["proteins_100g"]),
    carbs_g: num(n["carbohydrates_100g"]),
    fat_g: num(n["fat_100g"]),
  };
}

const CATEGORY: [RegExp, string][] = [
  [/frozen|surgel/, "frozen"],
  [/beverage|drink|water|juice|soda|getränk/, "drinks"],
  [/dair|milk|cheese|yogurt|butter|cream|käse/, "dairy"],
  [/egg/, "eggs"],
  [/poultry|chicken/, "poultry"],
  [/fish|seafood/, "fish"],
  [/meat|sausage|ham/, "meat"],
  [/bread|bakery|pastr/, "bakery"],
  [/fruit/, "fruit"],
  [/vegetable/, "vegetables"],
  [/canned|conserve/, "canned"],
  [/sauce|condiment|ketchup|mustard|dressing/, "sauces and condiments"],
  [/spice|herb|salt|pepper/, "spices"],
  [/oil|fat/, "oils and fats"],
  [/snack|sweet|chocolate|candy|biscuit|confection/, "snacks and sweets"],
  [/cereal|pasta|rice|flour|grain|legume|seed|nut/, "dry goods"],
];

/** "500 g", "1,5 l", "6 x 330 ml", "250ml" -> amount and unit; anything else is one piece. */
export function parseQuantity(text: string | null | undefined): { quantity: number; unit: Unit } {
  const t = (text ?? "").toLowerCase().replace(",", ".");
  const multi = t.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  const one = t.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  const m = multi
    ? { n: Number(multi[1]) * Number(multi[2]), u: multi[3]! }
    : one
      ? { n: Number(one[1]), u: one[2]! }
      : null;
  if (!m || !(m.n > 0)) return { quantity: 1, unit: "pieces" };
  if (m.u === "cl") return { quantity: Math.round(m.n * 10 * 1000) / 1000, unit: "ml" };
  return { quantity: Math.round(m.n * 1000) / 1000, unit: m.u as Unit };
}

/** Reads an Open Food Facts v2 answer; null when the product is unknown. */
export function parseOffProduct(code: string, json: unknown): ScannedProduct | null {
  const p = (json as { status?: number; product?: Record<string, unknown> } | null)?.product;
  if (!p) return null;
  const str = (k: string) => (typeof p[k] === "string" ? (p[k] as string).trim() : "");
  const base =
    str("product_name_de") || str("product_name") || str("product_name_en") || str("generic_name");
  if (!base) return null;
  const brand = str("brands").split(",")[0]?.trim() ?? "";
  const name =
    brand && !base.toLowerCase().includes(brand.toLowerCase()) ? `${base} (${brand})` : base;
  const tags = Array.isArray(p["categories_tags"])
    ? (p["categories_tags"] as unknown[]).join(" ").toLowerCase()
    : "";
  const category = CATEGORY.find(([re]) => re.test(tags))?.[1] ?? "other";
  const per100 = parseNutriments(p["nutriments"]);
  return {
    code,
    name: name.slice(0, 80),
    ...parseQuantity(str("quantity")),
    category,
    ...(per100 ? { per100 } : {}),
  };
}

export const isBarcode = (s: string) => /^\d{8,14}$/.test(s);

/** Looks a barcode up on Open Food Facts (free, no key). */
export async function lookupBarcode(
  code: string,
  fetcher: typeof fetch = fetch,
): Promise<ScannedProduct | null> {
  if (!isBarcode(code)) return null;
  const res = await fetcher(
    `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_de,product_name_en,generic_name,brands,quantity,categories_tags,nutriments`,
  );
  if (!res.ok) return null;
  return parseOffProduct(code, await res.json());
}
