/** A photo for a recipe: where the image is, and who to credit (Unsplash asks for it). */
export type Photo = { url: string; credit: string; link: string };

type PhotoFields = {
  image_url: string | null;
  image_credit: string | null;
  image_link: string | null;
};

/** The photo stored with a recipe, or null when there is none (not looked up yet, or nothing was found). */
export function photoOf(r: PhotoFields): Photo | null {
  return r.image_url
    ? {
        url: r.image_url,
        credit: r.image_credit ?? "",
        link: r.image_link ?? "https://unsplash.com",
      }
    : null;
}

/** Only https links to Unsplash images are kept: the browser never loads anything else. */
export function safePhoto(p: Photo | null | undefined): Photo | null {
  if (!p) return null;
  try {
    const u = new URL(p.url);
    const l = new URL(p.link);
    if (u.protocol !== "https:" || u.hostname !== "images.unsplash.com") return null;
    if (l.protocol !== "https:" || !/(^|\.)unsplash\.com$/.test(l.hostname)) return null;
    return { url: p.url, credit: p.credit.slice(0, 80), link: p.link };
  } catch {
    return null;
  }
}
