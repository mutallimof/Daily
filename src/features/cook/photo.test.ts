import { describe, expect, it, vi } from "vitest";
import { photoOf, safePhoto } from "./photo";

const good = {
  url: "https://images.unsplash.com/photo-1?w=900",
  credit: "Ada",
  link: "https://unsplash.com/photos/1?utm_source=daily&utm_medium=referral",
};

describe("photoOf", () => {
  it("is null until a photo is stored, and for 'looked up, nothing found'", () => {
    expect(photoOf({ image_url: null, image_credit: null, image_link: null })).toBeNull();
    expect(photoOf({ image_url: "", image_credit: null, image_link: null })).toBeNull();
    expect(photoOf({ image_url: good.url, image_credit: "Ada", image_link: good.link })).toEqual(
      good,
    );
  });
});

describe("safePhoto", () => {
  it("keeps Unsplash photos", () => expect(safePhoto(good)).toEqual(good));
  it("refuses other hosts, plain http and junk", () => {
    expect(safePhoto({ ...good, url: "https://evil.example/x.jpg" })).toBeNull();
    expect(safePhoto({ ...good, url: "http://images.unsplash.com/x.jpg" })).toBeNull();
    expect(safePhoto({ ...good, link: "https://evil.example/" })).toBeNull();
    expect(safePhoto({ ...good, url: "not a url" })).toBeNull();
    expect(safePhoto(null)).toBeNull();
  });
});
