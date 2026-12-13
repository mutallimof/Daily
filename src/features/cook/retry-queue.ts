/** A cooking-chat message that waits for the AI's free quota to come back, and is sent again by itself. */
export type Queued = { text: string; at: number; tries: number };

const KEY = "lifeplan.cookChatQueue";
/** After this many automatic tries the message is dropped and the plain error stays. */
export const MAX_TRIES = 4;
const MIN_WAIT_MS = 5_000;
const MAX_WAIT_MS = 12 * 3_600_000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** When to ask again: the time the server named, but never sooner than 5 s or later than 12 h from now. */
export function queueMessage(
  text: string,
  retryAt: number,
  tries: number,
  now = Date.now(),
): Queued {
  return { text, tries, at: Math.min(now + MAX_WAIT_MS, Math.max(now + MIN_WAIT_MS, retryAt)) };
}

/** Whether a failed message should be queued: the server named a time and we have not tried too often. */
export const shouldQueue = (retryAt: number | undefined, tries: number): retryAt is number =>
  typeof retryAt === "number" && Number.isFinite(retryAt) && tries < MAX_TRIES;

export const waitMs = (q: Queued, now = Date.now()) => Math.max(0, q.at - now);

/** "09:05" in the viewer's time zone (today), or with the weekday when it is not today. */
export function clock(at: number, now = Date.now()): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date(now).toDateString()
    ? time
    : `${d.toLocaleDateString([], { weekday: "short" })} ${time}`;
}

export function loadQueued(): Queued | null {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Queued>;
    if (
      typeof v.text !== "string" ||
      !v.text.trim() ||
      typeof v.at !== "number" ||
      typeof v.tries !== "number"
    )
      return null;
    return { text: v.text.slice(0, 2000), at: v.at, tries: Math.max(0, Math.floor(v.tries)) };
  } catch {
    return null;
  }
}

export function saveQueued(q: Queued | null): void {
  try {
    if (q) store()?.setItem(KEY, JSON.stringify(q));
    else store()?.removeItem(KEY);
  } catch {
    // private mode or full storage: the queue then only lives while the page is open
  }
}
