import { describe, expect, it } from "vitest";
import { dishKind, foodArt, itemKind } from "./art";

describe("itemKind", () => {
  it("reads German and English names", () => {
    expect(itemKind("Vollmilch 3,5%")).toBe("milk");
    expect(itemKind("Griechischer Joghurt")).toBe("yogurt");
    expect(itemKind("American Sandwich Bread")).toBe("bread");
    expect(itemKind("Hähnchenbrustfilet")).toBe("chicken");
    expect(itemKind("Schwarzer Pfeffer")).toBe("spice");
    expect(itemKind("Paprika rot")).toBe("pepper");
    expect(itemKind("Rote Linsen")).toBe("beans");
  });
  it("falls back to the category, then a bag", () => {
    expect(itemKind("Xyz", "fruit")).toBe("apple");
    expect(itemKind("Xyz", "household")).toBe("household");
    expect(itemKind("Xyz")).toBe("bag");
  });
});

describe("dishKind", () => {
  it("matches German and English recipe titles", () => {
    expect(dishKind("Spaghetti Bolognese")).toBe("pasta");
    expect(dishKind("Hähnchen-Curry mit Reis")).toBe("curry");
    expect(dishKind("Blueberry pancakes")).toBe("pancakes");
    expect(dishKind("Schokokuchen")).toBe("cake");
    expect(dishKind("Linsensuppe")).toBe("soup");
    expect(dishKind("Lachs mit Gemüse")).toBe("fish");
    expect(dishKind("Overnight oats")).toBe("oats");
  });
  it("falls back to an empty plate", () => {
    expect(dishKind("Mystery")).toBeNull();
    expect(foodArt("Mystery", "voxel")).toBe("/art/dish/vox/plate.svg");
    expect(foodArt("Pizza Margherita", "widgets")).toBe("/art/dish/clay/pizza.svg");
  });
});
