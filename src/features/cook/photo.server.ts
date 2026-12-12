import { safePhoto, type Photo } from "./photo";

type UnsplashResponse = {
  results?: { urls?: { regular?: string }; user?: { name?: string }; links?: { html?: string; download_location?: string } }[];
};

const UTM = "utm_source=daily&utm_medium=referral";

/**
 * Looks up one landscape photo for a dish on Unsplash. Returns null when nothing fits. Throws only when Unsplash itself
 * fails (bad key, over the limit), so the caller can tell "no photo" from "try later".
 */
export async function searchUnsplash(title: string, key: string, fetchImpl: typeof fetch = fetch): Promise<Photo | null> {
  const q = title.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!q) return null;
  const headers = { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" };
  const res = await fetchImpl(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(`${q} food`)}&per_page=3&orientation=landscape&content_filter=high`,
    { headers },
  );
  if (!res.ok) throw new Error(`Unsplash answered ${res.status}`);
  const body = (await res.json()) as UnsplashResponse;
  for (const p of body.results ?? []) {
    const html = p.links?.html ?? "";
    const found = safePhoto({
      url: p.urls?.regular ?? "",
      credit: p.user?.name ?? "",
      link: html ? `${html}${html.includes("?") ? "&" : "?"}${UTM}` : "",
    });
    if (!found) continue;
    // Unsplash asks apps to report a photo they show. Best effort: a failure here must not lose the photo.
    const ping = p.links?.download_location;
    if (ping && /^https:\/\/api\.unsplash\.com\//.test(ping)) {
      try {
        await fetchImpl(ping, { headers });
      } catch {
        /* ignore */
      }
    }
    return found;
  }
  return null;
}
