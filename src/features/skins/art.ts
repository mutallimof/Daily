import { gymKind } from "@/components/Illustration";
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

/** Recipe titles to dishes, German and English. Order matters: the first match wins (pancake before cake). */
const DISHES: [RegExp, string][] = [
  [/smoothie|shake|lassi/i, "smoothie"],
  [/pfannkuchen|pancake|crêpe|crepe|eierkuchen|waffel|waffle/i, "pancakes"],
  [/shakshuka|menemen|eier in tomaten/i, "shakshuka"],
  [/omelett|omelet|frittata|rührei|scrambled|tortilla de patatas/i, "omelette"],
  [/kuchen|cake|torte|muffin|brownie|tiramisu|dessert|pudding/i, "cake"],
  [/keks|cookie|plätzchen|biscuit/i, "cookies"],
  [/pizza|flammkuchen/i, "pizza"],
  [/burger/i, "burger"],
  [/taco|quesadilla|nacho|fajita/i, "tacos"],
  [/wrap|burrito|döner|doner|kebab|dürüm|shawarma/i, "wrap"],
  [/sushi|maki|onigiri/i, "sushi"],
  [/sandwich|panini|bagel|club|stulle|baguette/i, "sandwich"],
  [/toast|bruschetta|stulle|brot mit|on bread/i, "toast"],
  [/ramen|pho|udon|nudelsuppe|noodle soup/i, "ramen"],
  [/suppe|soup|eintopf|stew|chili con|gulasch|goulash|brühe|broth|borscht|minestrone/i, "soup"],
  [/curry|dal\b|dhal|masala|korma|tikka/i, "curry"],
  [
    /wok|stir[- ]?fry|gebraten|fried rice|bratreis|bratnudel|pad thai|chow mein|noodles?\b|nudeln asia/i,
    "stirfry",
  ],
  [
    /pasta|spaghetti|penne|nudel|lasagne|lasagna|tagliatelle|fusilli|carbonara|bolognese|gnocchi|mac.?n.?cheese|risotto/i,
    "pasta",
  ],
  [/bowl|poke|buddha|reis|rice|bibimbap|couscous|quinoa|bulgur/i, "ricebowl"],
  [/salat|salad|slaw/i, "salad"],
  [/porridge|haferbrei|oats|overnight|müsli|muesli|granola|joghurt|yog/i, "oats"],
  [/lachs|salmon|fisch|fish|thunfisch|tuna|garnele|shrimp|prawn|forelle|kabeljau|cod/i, "fish"],
  [/steak|rind|beef|schnitzel|kotelett|frikadelle|meatball|hack|schwein|pork|lamm|lamb/i, "steak"],
  [/hähnchen|haehnchen|huhn|chicken|pute|turkey|chick/i, "chicken"],
];
/** The dish drawing for a recipe title, or null when nothing matches (then a plate with its ingredients is drawn). */
export function dishKind(title: string): string | null {
  return DISHES.find(([re]) => re.test(title))?.[1] ?? null;
}
const dir = (skin: Look) => (skin === "voxel" ? "vox" : "clay");
/** A dish for a recipe title, or the empty plate when the title matches no dish. */
export function foodArt(title: string, skin: Look): string {
  return `/art/dish/${dir(skin)}/${dishKind(title) ?? "plate"}.svg`;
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
