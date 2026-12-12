import { describe, expect, it } from "vitest";
import { itemKind } from "./art";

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
