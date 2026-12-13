/** The avatars: 3D characters for Widgets, voxel people and pets for Voxel. Each has a sprite sheet of 9 frames. */
import type { SkinId } from "@/lib/skins";

export type AvatarGroup = "people" | "animals";
export type Avatar = {
  id: string;
  label: string;
  group: AvatarGroup;
  /** The file under /art/pets/(w|v)/, without .webp. Colour variants share a sheet. */
  sheet: string;
  /** A CSS filter for colour variants. */
  filter?: string;
};

/** Frames in each sheet, left to right. */
export const FRAME = {
  idle: 0,
  walk: [1, 2, 3, 4],
  sit: 5,
  sleep: 6,
  cheer: 7,
  dangle: 8,
} as const;
export const FRAMES = 9;

/** Which way the drawings face: Widgets characters look right, voxel ones left. */
export const FACES: Record<SkinId, 1 | -1> = { widgets: 1, voxel: -1 };

export const WIDGETS_AVATARS: readonly Avatar[] = [
  { id: "w-skull", label: "Skull", group: "people", sheet: "w-skull" },
  { id: "w-cappy", label: "Cappy", group: "people", sheet: "w-cappy" },
  { id: "w-froggy", label: "Froggy", group: "people", sheet: "w-froggy" },
  { id: "w-ro", label: "Ro", group: "people", sheet: "w-ro" },
  { id: "w-wizzir", label: "Wizzir", group: "people", sheet: "w-wizzir" },
  { id: "w-mushy", label: "Mushy", group: "people", sheet: "w-mushy" },
  { id: "w-witch", label: "Witch", group: "people", sheet: "w-witch" },
  { id: "w-dinokid", label: "Dino Kid", group: "people", sheet: "w-dinokid" },
  { id: "w-mafiossini", label: "Mafiossini", group: "people", sheet: "w-mafiossini" },
  { id: "w-david", label: "David", group: "people", sheet: "w-david" },
  { id: "w-astronaut", label: "Astronaut", group: "people", sheet: "w-astronaut" },
  { id: "w-polybot", label: "Polybot", group: "people", sheet: "w-polybot" },
  { id: "w-jennifer", label: "Jennifer", group: "people", sheet: "w-jennifer" },
  { id: "w-fungus", label: "Fungus", group: "people", sheet: "w-fungus" },
  { id: "w-angry", label: "Angry", group: "people", sheet: "w-angry" },
  { id: "w-expol", label: "Expol", group: "people", sheet: "w-expol" },
  { id: "w-muscary", label: "Muscary", group: "people", sheet: "w-muscary" },
  { id: "w-pipe", label: "Pipe", group: "people", sheet: "w-pipe" },
  { id: "w-eggboy", label: "Egg Boy", group: "people", sheet: "w-eggboy" },
  { id: "w-uniconperson", label: "Unicorn", group: "people", sheet: "w-uniconperson" },
  { id: "w-banhammerdude", label: "Ban Hammer Dude", group: "people", sheet: "w-banhammerdude" },
  { id: "w-eyewizard", label: "Eye Wizard", group: "people", sheet: "w-eyewizard" },
  { id: "w-supersup", label: "Super Sup", group: "people", sheet: "w-supersup" },
  { id: "w-cosmicperson", label: "Cosmic Person", group: "people", sheet: "w-cosmicperson" },
  { id: "w-wonkerls", label: "Wonkerls", group: "people", sheet: "w-wonkerls" },
  { id: "w-coolturtle", label: "Cool Turtle", group: "people", sheet: "w-coolturtle" },
  { id: "w-knight", label: "Knight", group: "people", sheet: "w-knight" },
  { id: "w-barbarian", label: "Barbarian", group: "people", sheet: "w-barbarian" },
  { id: "w-mage", label: "Mage", group: "people", sheet: "w-mage" },
  { id: "w-rogue", label: "Rogue", group: "people", sheet: "w-rogue" },
  {
    id: "w-skeleton-minion",
    label: "Skeleton minion",
    group: "people",
    sheet: "w-skeleton-minion",
  },
  {
    id: "w-skeleton-warrior",
    label: "Skeleton warrior",
    group: "people",
    sheet: "w-skeleton-warrior",
  },
  { id: "w-skeleton-mage", label: "Skeleton mage", group: "people", sheet: "w-skeleton-mage" },
  { id: "w-skeleton-rogue", label: "Skeleton rogue", group: "people", sheet: "w-skeleton-rogue" },
  { id: "w-robot", label: "Robot", group: "people", sheet: "w-robot" },
  { id: "w-cat", label: "Cat", group: "animals", sheet: "w-cat" },
  { id: "w-fox", label: "Fox", group: "animals", sheet: "w-fox" },
  { id: "w-owl", label: "Owl", group: "animals", sheet: "w-owl" },
  { id: "w-pig", label: "Pig", group: "animals", sheet: "w-pig" },
  { id: "w-sheep", label: "Sheep", group: "animals", sheet: "w-sheep" },
  { id: "w-cow", label: "Cow", group: "animals", sheet: "w-cow" },
  {
    id: "w-cat-grey",
    label: "Grey cat",
    group: "animals",
    sheet: "w-cat",
    filter: "grayscale(1) brightness(1.1)",
  },
  {
    id: "w-cat-night",
    label: "Night cat",
    group: "animals",
    sheet: "w-cat",
    filter: "grayscale(1) brightness(.5) contrast(1.3)",
  },
  {
    id: "w-fox-silver",
    label: "Silver fox",
    group: "animals",
    sheet: "w-fox",
    filter: "grayscale(.9) brightness(1.15)",
  },
  {
    id: "w-owl-snow",
    label: "Snow owl",
    group: "animals",
    sheet: "w-owl",
    filter: "grayscale(1) brightness(1.45)",
  },
  {
    id: "w-sheep-black",
    label: "Black sheep",
    group: "animals",
    sheet: "w-sheep",
    filter: "brightness(.4) contrast(1.2)",
  },
  {
    id: "w-robot-sky",
    label: "Sky robot",
    group: "people",
    sheet: "w-robot",
    filter: "hue-rotate(160deg)",
  },
  {
    id: "w-mage-forest",
    label: "Forest mage",
    group: "people",
    sheet: "w-mage",
    filter: "hue-rotate(60deg)",
  },
  {
    id: "w-knight-gold",
    label: "Golden knight",
    group: "people",
    sheet: "w-knight",
    filter: "sepia(1) saturate(2.5) brightness(1.05)",
  },
  {
    id: "w-froggy-berry",
    label: "Berry frog",
    group: "people",
    sheet: "w-froggy",
    filter: "hue-rotate(200deg)",
  },
];

export const VOXEL_AVATARS: readonly Avatar[] = [
  { id: "v-beardo1", label: "Beardo", group: "people", sheet: "v-beardo1" },
  { id: "v-beau", label: "Beau", group: "people", sheet: "v-beau" },
  { id: "v-bridget", label: "Bridget", group: "people", sheet: "v-bridget" },
  { id: "v-bro", label: "Bro", group: "people", sheet: "v-bro" },
  { id: "v-brookie", label: "Brookie", group: "people", sheet: "v-brookie" },
  { id: "v-butcher", label: "Butcher", group: "people", sheet: "v-butcher" },
  { id: "v-chef", label: "Chef", group: "people", sheet: "v-chef" },
  { id: "v-cop1", label: "Cop", group: "people", sheet: "v-cop1" },
  { id: "v-costume1", label: "Costume 1", group: "people", sheet: "v-costume1" },
  { id: "v-costume2", label: "Costume 2", group: "people", sheet: "v-costume2" },
  { id: "v-costume3", label: "Costume 3", group: "people", sheet: "v-costume3" },
  { id: "v-costume4", label: "Costume 4", group: "people", sheet: "v-costume4" },
  { id: "v-eskimo", label: "Eskimo", group: "people", sheet: "v-eskimo" },
  { id: "v-goth1", label: "Goth", group: "people", sheet: "v-goth1" },
  { id: "v-hazmat1", label: "Hazmat", group: "people", sheet: "v-hazmat1" },
  { id: "v-headphones", label: "Headphones", group: "people", sheet: "v-headphones" },
  { id: "v-hunter1", label: "Hunter", group: "people", sheet: "v-hunter1" },
  { id: "v-janitor", label: "Janitor", group: "people", sheet: "v-janitor" },
  { id: "v-lady1", label: "Lady 1", group: "people", sheet: "v-lady1" },
  { id: "v-lady2", label: "Lady 2", group: "people", sheet: "v-lady2" },
  { id: "v-lady3", label: "Lady 3", group: "people", sheet: "v-lady3" },
  { id: "v-lady4", label: "Lady 4", group: "people", sheet: "v-lady4" },
  { id: "v-mailman", label: "Mailman", group: "people", sheet: "v-mailman" },
  { id: "v-mayor", label: "Mayor", group: "people", sheet: "v-mayor" },
  { id: "v-mechanic", label: "Mechanic", group: "people", sheet: "v-mechanic" },
  { id: "v-mike", label: "Mike", group: "people", sheet: "v-mike" },
  { id: "v-nun", label: "Nun", group: "people", sheet: "v-nun" },
  { id: "v-nurse", label: "Nurse", group: "people", sheet: "v-nurse" },
  { id: "v-paramedic1", label: "Paramedic", group: "people", sheet: "v-paramedic1" },
  { id: "v-ponytail1", label: "Ponytail 1", group: "people", sheet: "v-ponytail1" },
  { id: "v-ponytail2", label: "Ponytail 2", group: "people", sheet: "v-ponytail2" },
  { id: "v-ponytail3", label: "Ponytail 3", group: "people", sheet: "v-ponytail3" },
  { id: "v-punk", label: "Punk", group: "people", sheet: "v-punk" },
  { id: "v-raver1", label: "Raver 1", group: "people", sheet: "v-raver1" },
  { id: "v-raver2", label: "Raver 2", group: "people", sheet: "v-raver2" },
  { id: "v-robot", label: "Robot", group: "people", sheet: "v-robot" },
  { id: "v-scientist", label: "Scientist", group: "people", sheet: "v-scientist" },
  { id: "v-sports1", label: "Sports 1", group: "people", sheet: "v-sports1" },
  { id: "v-sports2", label: "Sports 2", group: "people", sheet: "v-sports2" },
  { id: "v-suit1", label: "Suit", group: "people", sheet: "v-suit1" },
  { id: "v-sumo1", label: "Sumo", group: "people", sheet: "v-sumo1" },
  { id: "v-super1", label: "Super 1", group: "people", sheet: "v-super1" },
  { id: "v-super2", label: "Super 2", group: "people", sheet: "v-super2" },
  { id: "v-thief", label: "Thief", group: "people", sheet: "v-thief" },
  { id: "v-worker1", label: "Worker", group: "people", sheet: "v-worker1" },
  { id: "v-zombie1", label: "Zombie", group: "people", sheet: "v-zombie1" },
  { id: "v-cat1", label: "Tabby cat", group: "animals", sheet: "v-cat1" },
  { id: "v-cat2", label: "Black cat", group: "animals", sheet: "v-cat2" },
  { id: "v-dog1", label: "Puppy", group: "animals", sheet: "v-dog1" },
  { id: "v-dog2", label: "Spotty dog", group: "animals", sheet: "v-dog2" },
];

export const DEFAULT_AVATAR: Record<SkinId, string> = { widgets: "w-cat", voxel: "v-mike" };

export const avatarsFor = (skin: SkinId): readonly Avatar[] =>
  skin === "voxel" ? VOXEL_AVATARS : WIDGETS_AVATARS;

/** The avatar with that id in the style, else the style's default. */
export function findAvatar(skin: SkinId, id: string | null | undefined): Avatar {
  const list = avatarsFor(skin);
  return list.find((a) => a.id === id) ?? list.find((a) => a.id === DEFAULT_AVATAR[skin])!;
}

export const sheetUrl = (skin: SkinId, a: Avatar) =>
  `/art/pets/${skin === "voxel" ? "v" : "w"}/${a.sheet}.webp`;
