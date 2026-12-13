import { afterEach, describe, expect, it } from "vitest";
import {
  MAX_TRIES,
  clock,
  loadQueued,
  queueMessage,
  saveQueued,
  shouldQueue,
  waitMs,
} from "./retry-queue";

afterEach(() => saveQueued(null));

describe("retry queue", () => {
  it("waits for the time the server named, within 5 s .. 12 h", () => {
    const now = 1_000_000;
    expect(queueMessage("hi", now + 3_600_000, 0, now).at).toBe(now + 3_600_000);
    expect(queueMessage("hi", now - 5000, 0, now).at).toBe(now + 5000);
    expect(queueMessage("hi", now + 99 * 3_600_000, 0, now).at).toBe(now + 12 * 3_600_000);
  });

  it("queues only when a time is named and the tries are not used up", () => {
    expect(shouldQueue(undefined, 0)).toBe(false);
    expect(shouldQueue(Date.now() + 1000, 0)).toBe(true);
    expect(shouldQueue(Date.now() + 1000, MAX_TRIES)).toBe(false);
    expect(shouldQueue(Number.NaN, 0)).toBe(false);
  });

  it("remembers a queued message across a reload, and forgets it again", () => {
    saveQueued({ text: "dinner?", at: 5, tries: 2 });
    expect(loadQueued()).toEqual({ text: "dinner?", at: 5, tries: 2 });
    saveQueued(null);
    expect(loadQueued()).toBeNull();
  });

  it("ignores damaged stored data", () => {
    localStorage.setItem("lifeplan.cookChatQueue", "{not json");
    expect(loadQueued()).toBeNull();
    localStorage.setItem("lifeplan.cookChatQueue", JSON.stringify({ text: "", at: 1, tries: 0 }));
    expect(loadQueued()).toBeNull();
    localStorage.setItem(
      "lifeplan.cookChatQueue",
      JSON.stringify({ text: "x", at: "soon", tries: 0 }),
    );
    expect(loadQueued()).toBeNull();
  });

  it("computes the wait and shows a clock time", () => {
    expect(waitMs({ text: "x", at: 10_000, tries: 0 }, 4_000)).toBe(6_000);
    expect(waitMs({ text: "x", at: 1_000, tries: 0 }, 4_000)).toBe(0);
    expect(
      clock(new Date(2026, 0, 5, 9, 5).getTime(), new Date(2026, 0, 5, 3, 0).getTime()),
    ).toMatch(/9:05|09:05/);
    expect(
      clock(new Date(2026, 0, 6, 9, 5).getTime(), new Date(2026, 0, 5, 3, 0).getTime()),
    ).toMatch(/\w{3}.*9:05|\w{3}.*09:05/);
  });
});
