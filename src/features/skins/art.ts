import { foodKind, gymKind } from "@/components/Illustration";
import type { SkinId } from "@/lib/skins";

type Look = SkinId;
const CLAY = "/art/clay/";
const VOX = "/art/vox/";

const GYM: Record<string, Record<Look, string>> = {
  barbell: {
    widgets: CLAY + "dumbbell-dark.svg",
    voxel: VOX + "barbell.svg",
  },
  dumbbell: {
    widgets: CLAY + "dumbbell.svg",
    voxel: VOX + "dumbbell.svg",
  },
  kettlebell: {
    widgets: CLAY + "kettlebell.svg",
    voxel: VOX + "kettle.svg",
  },
  pullup: {
    widgets: CLAY + "dumbbell-dark.svg",
    voxel: VOX + "barbell.svg",
  },
  mat: { widgets: CLAY + "mat.svg", voxel: VOX + "potion.svg" },
  shoe: { widgets: CLAY + "shoe.svg", voxel: VOX + "potion.svg" },
};
/** A piece of kit for a session or exercise, drawn in the style's own way. */
export function gymArt(name: string, skin: Look, index = 0): string {
  return GYM[gymKind(name, index)]?.[skin] ?? GYM["dumbbell"]![skin];
}

const FOOD: Record<string, Record<Look, string>> = {
  soup: { widgets: CLAY + "soup.svg", voxel: VOX + "bowl.svg" },
  pasta: { widgets: CLAY + "ramen.svg", voxel: VOX + "bowl.svg" },
  salad: { widgets: CLAY + "salad.svg", voxel: VOX + "avocado.svg" },
  egg: { widgets: CLAY + "egg.svg", voxel: VOX + "egg.svg" },
  fish: { widgets: CLAY + "ramen.svg", voxel: VOX + "bowl.svg" },
  rice: { widgets: CLAY + "rice.svg", voxel: VOX + "bowl.svg" },
  sweet: { widgets: CLAY + "apple.svg", voxel: VOX + "apple.svg" },
  meat: { widgets: CLAY + "ramen.svg", voxel: VOX + "bowl.svg" },
  bowl: { widgets: CLAY + "salad.svg", voxel: VOX + "bowl.svg" },
};
/** A dish for a recipe title. */
export function foodArt(title: string, skin: Look): string {
  return FOOD[foodKind(title)]?.[skin] ?? FOOD["bowl"]![skin];
}

/** Pantry items: German and English names first, then the item's category. Order matters (black pepper before peppers). */
const ITEMS: [RegExp, string][] = [
  [
    /spül|seife|soap|toilett|küchenrolle|papier|paper|reiniger|clean|waschmittel|detergent|schwamm|müllbeutel/i,
    "household",
  ],
  [
    /pfeffer|salz|\bsalt\b|gewürz|spice|zimt|cinnamon|curry|kreuzkümmel|cumin|oregano|thymian|paprikapulver|chilipulver|muskat/i,
    "spice",
  ],
  [/tiefkühl|\btk\b|frozen|eiscreme|ice cream|pizza/i, "frozen"],
  [/joghurt|yog|quark|skyr/i, "yogurt"],
  [/buttermilch|milch|milk|sahne|cream/i, "milk"],
  [/käse|kaese|cheese|gouda|feta|mozzarella|parmesan|emmentaler|halloumi|cheddar/i, "cheese"],
  [/butter|margarine/i, "butter"],
  [/\bei\b|eier|\begg/i, "egg"],
  [/brot|bread|toast|brötchen|baguette|bagel|wrap|tortilla/i, "bread"],
  [/nudel|pasta|spaghetti|penne|fusilli|lasagne|noodle|tagliatelle/i, "pasta"],
  [/reis|rice|risotto|couscous|bulgur|quinoa/i, "rice"],
  [/mehl|flour|zucker|sugar|backpulver|stärke/i, "flour"],
  [/müsli|muesli|cereal|haferflocken|\boat|granola|cornflakes/i, "cereal"],
  [/bohne|bean|kichererbse|chickpea|linse|lentil|erbse/i, "beans"],
  [/honig|honey|marmelade|jam|konfitüre|nutella|aufstrich/i, "honey"],
  [/tomatenmark|passata|dose|canned|konserve|mais\b|corn\b/i, "can"],
  [/olivenöl|öl\b|oel\b|\boil\b|essig|vinegar/i, "oil"],
  [/soße|sosse|sauce|ketchup|mayo|senf|mustard|soja|soy|sriracha|dressing|pesto/i, "sauce"],
  [/wasser|water|sprudel/i, "water"],
  [/saft|juice|smoothie/i, "juice"],
  [/cola|limo|sprite|fanta|soda|energy|bier|beer/i, "soda"],
  [/kaffee|coffee|espresso/i, "coffee"],
  [/\btee\b|\btea\b/i, "tea"],
  [/schoko|choco|kakao|cocoa/i, "chocolate"],
  [/keks|cookie|biscuit|kuchen|cake|waffel|cracker|chips/i, "cookie"],
  [/nuss|nüsse|\bnut|mandel|almond|cashew|erdnuss|peanut|walnuss|samen|seed/i, "nuts"],
  [/banane|banana/i, "banana"],
  [/apfel|äpfel|apple|birne|pear/i, "apple"],
  [/beere|berry|erdbeer|heidel|himbeer|traube|grape|kirsch|cherry/i, "berries"],
  [/zitrone|lemon|limette|lime/i, "lemon"],
  [/orange|mandarine|clementine|pfirsich|peach|nektarine|aprikose|mango|melone/i, "orange"],
  [/avocado/i, "avocado"],
  [/tomate|tomato/i, "tomato"],
  [/karotte|möhre|carrot/i, "carrot"],
  [/zwiebel|onion|lauch|leek|schalotte/i, "onion"],
  [/knoblauch|garlic|ingwer|ginger/i, "garlic"],
  [/kartoffel|potato/i, "potato"],
  [/gurke|cucumber|zucchini/i, "cucumber"],
  [/paprika|bell pepper|peperoni|chili|jalape/i, "pepper"],
  [/pilz|champignon|mushroom/i, "mushroom"],
  [
    /salat|lettuce|spinat|spinach|kohl|cabbage|brokkoli|broccoli|rucola|kräuter|herb|petersilie|basilikum/i,
    "greens",
  ],
  [/tofu|tempeh|seitan/i, "tofu"],
  [/hähnchen|haehnchen|huhn|chicken|pute|turkey|geflügel/i, "chicken"],
  [/wurst|würst|sausage|salami|schinken|\bham\b|bacon|speck/i, "sausage"],
  [/fisch|fish|lachs|salmon|thunfisch|tuna|garnele|shrimp|forelle/i, "fish"],
  [/rind|beef|steak|hack|mince|schwein|pork|fleisch|meat|lamm/i, "steak"],
];
const BY_CATEGORY: Record<string, string> = {
  vegetables: "greens",
  fruit: "apple",
  meat: "steak",
  poultry: "chicken",
  fish: "fish",
  dairy: "milk",
  eggs: "egg",
  bakery: "bread",
  "dry goods": "rice",
  canned: "can",
  "sauces and condiments": "sauce",
  spices: "spice",
  "oils and fats": "oil",
  "snacks and sweets": "cookie",
  drinks: "water",
  frozen: "frozen",
  household: "household",
};
/** Which food icon a pantry item gets. */
export function itemKind(name: string, category?: string | null): string {
  return ITEMS.find(([re]) => re.test(name))?.[1] ?? BY_CATEGORY[category ?? ""] ?? "bag";
}
/** A pantry item drawn in the style's way: clay (Widgets) or voxel. */
export function itemArt(name: string, skin: Look, category?: string | null): string {
  return `/art/food/${skin === "voxel" ? "vox" : "clay"}/${itemKind(name, category)}.svg`;
}
