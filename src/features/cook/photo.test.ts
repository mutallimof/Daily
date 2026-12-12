import { describe, expect, it, vi } from "vitest";
import { photoOf, safePhoto } from "./photo";
import { searchUnsplash } from "./photo.server";

const good = { url: "https://images.unsplash.com/photo-1?w=900", credit: "Ada", link: "https://unsplash.com/photos/1?utm_source=daily&utm_medium=referral" };

describe("photoOf", () => {
  it("is null until a photo is stored, and for 'looked up, nothing found'", () => {
    expect(photoOf({ image_url: null, image_credit: null, image_link: null })).toBeNull();
    expect(photoOf({ image_url: "", image_credit: null, image_link: null })).toBeNull();
    expect(photoOf({ image_url: good.url, image_credit: "Ada", image_link: good.link })).toEqual(good);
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

describe("searchUnsplash", () => {
  const reply = (body: unknown, ok = true, status = 200) => vi.fn(async () => ({ ok, status, json: async () => body }) as unknown as Response);

  it("returns the first usable landscape photo and sends the key in the header", async () => {
    const f = reply({ results: [{ urls: { regular: good.url }, user: { name: "Ada" }, links: { html: "https://unsplash.com/photos/1" } }] });
    expect(await searchUnsplash("Lentil dal", "KEY", f)).toEqual(good);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("query=Lentil%20dal%20food");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Client-ID KEY");
  });
  it("skips photos that are not safe and returns null when none is left", async () => {
    const f = reply({ results: [{ urls: { regular: "https://evil.example/a.jpg" }, user: { name: "x" }, links: { html: "https://evil.example/" } }] });
    expect(await searchUnsplash("Soup", "KEY", f)).toBeNull();
    expect(await searchUnsplash("Soup", "KEY", reply({ results: [] }))).toBeNull();
    expect(await searchUnsplash("   ", "KEY", f)).toBeNull();
  });
  it("throws when Unsplash refuses, so the caller can try later", async () => {
    await expect(searchUnsplash("Soup", "KEY", reply({}, false, 429))).rejects.toThrow("429");
  });
});
