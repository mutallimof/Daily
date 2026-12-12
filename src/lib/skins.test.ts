import { describe, expect, it } from "vitest";
import { parseSkin, SKINS } from "./skins";

describe("parseSkin", () => {
  it("keeps a known style", () => {
    for (const s of SKINS) expect(parseSkin(s.id)).toBe(s.id);
  });
  it("falls back to classic", () => {
    expect(parseSkin(null)).toBe("classic");
    expect(parseSkin("neon")).toBe("classic");
  });
});
