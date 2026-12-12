import { foodKind, gymKind } from "@/components/Illustration";
import type { SkinId } from "@/lib/skins";

type Look = Exclude<SkinId, "classic">;
const CLAY = "/art/clay/",
  VOX = "/art/vox/",
  PLATE = "/art/plate/";

const GYM: Record<string, Record<Look, string>> = {
  barbell: {
    widgets: CLAY + "dumbbell-dark.svg",
    voxel: VOX + "barbell.svg",
    studio: CLAY + "dumbbell-dark.svg",
  },
  dumbbell: {
    widgets: CLAY + "dumbbell.svg",
    voxel: VOX + "dumbbell.svg",
    studio: CLAY + "dumbbell-blush.svg",
  },
  kettlebell: {
    widgets: CLAY + "kettlebell.svg",
    voxel: VOX + "kettle.svg",
    studio: CLAY + "kettlebell.svg",
  },
  pullup: {
    widgets: CLAY + "dumbbell-dark.svg",
    voxel: VOX + "barbell.svg",
    studio: CLAY + "dumbbell.svg",
  },
  mat: { widgets: CLAY + "mat.svg", voxel: VOX + "potion.svg", studio: CLAY + "mat.svg" },
  shoe: { widgets: CLAY + "shoe.svg", voxel: VOX + "potion.svg", studio: CLAY + "shoe.svg" },
};
/** A piece of kit for a session or exercise, drawn in the style's own way. */
export function gymArt(name: string, skin: Look, index = 0): string {
  return GYM[gymKind(name, index)]?.[skin] ?? GYM["dumbbell"]![skin];
}

const FOOD: Record<string, Record<Look, string>> = {
  soup: { widgets: CLAY + "soup.svg", voxel: VOX + "bowl.svg", studio: PLATE + "soup.svg" },
  pasta: { widgets: CLAY + "ramen.svg", voxel: VOX + "bowl.svg", studio: PLATE + "pasta.svg" },
  salad: { widgets: CLAY + "salad.svg", voxel: VOX + "avocado.svg", studio: PLATE + "salad.svg" },
  egg: { widgets: CLAY + "egg.svg", voxel: VOX + "egg.svg", studio: PLATE + "eggs.svg" },
  fish: { widgets: CLAY + "ramen.svg", voxel: VOX + "bowl.svg", studio: PLATE + "poke.svg" },
  rice: { widgets: CLAY + "rice.svg", voxel: VOX + "bowl.svg", studio: PLATE + "poke.svg" },
  sweet: { widgets: CLAY + "apple.svg", voxel: VOX + "apple.svg", studio: PLATE + "oats.svg" },
  meat: { widgets: CLAY + "ramen.svg", voxel: VOX + "bowl.svg", studio: PLATE + "eggs.svg" },
  bowl: { widgets: CLAY + "salad.svg", voxel: VOX + "bowl.svg", studio: PLATE + "salad.svg" },
};
/** A dish for a recipe title. */
export function foodArt(title: string, skin: Look): string {
  return FOOD[foodKind(title)]?.[skin] ?? FOOD["bowl"]![skin];
}

const ITEMS: [RegExp, string][] = [
  [/milch|milk|joghurt|yog|sahne|cream/i, "milk"],
  [/ei\b|eier|egg/i, "egg"],
  [/avocado/i, "avocado"],
  [/käse|cheese|feta|mozzarella|gouda/i, "cheese"],
  [/apfel|äpfel|apple|obst|fruit|banane|banana|beere|berry|traube/i, "apple"],
  [/karotte|möhre|carrot|gemüse|veg|tomate|tomato|paprika|zucchini/i, "carrot"],
  [/brot|bread|toast|brötchen|mehl|flour|nudel|pasta|reis|rice/i, "bread"],
];
/** A pantry item by name. Unknown things get a bottle (clay) or a potion (voxel). */
export function itemArt(name: string, skin: Look): string {
  const k = ITEMS.find(([re]) => re.test(name))?.[1];
  if (skin === "voxel") return VOX + (k ?? "potion") + ".svg";
  const clay: Record<string, string> = {
    milk: "milk",
    egg: "egg",
    avocado: "avocado",
    cheese: "bottle",
    apple: "apple",
    carrot: "carrot",
    bread: "rice",
  };
  return CLAY + (k ? clay[k] : "bottle") + ".svg";
}
