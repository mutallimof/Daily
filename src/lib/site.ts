/** The public address of the app, for link previews. Set VITE_SITE_URL on the host when the domain changes. */
export const SITE_URL = (
  (import.meta.env["VITE_SITE_URL"] as string | undefined) ||
  "https://personal-plan-nine.vercel.app"
).replace(/\/$/, "");

/** Meta tags for the share image (LinkedIn, WhatsApp, X, Slack…). */
export const SHARE_META = [
  { property: "og:image", content: `${SITE_URL}/og.png` },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: "Daily: your gym and your kitchen in one app" },
  { property: "og:site_name", content: "Daily" },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:image", content: `${SITE_URL}/og.png` },
];
