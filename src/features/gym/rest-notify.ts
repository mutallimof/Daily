import { useSyncExternalStore } from "react";
import { feedback } from "@/lib/feedback";

/**
 * "Tell me when rest is over": a sound/vibration in the app, and a notification when the app is in the background
 * (the phone shows it on the lock screen). The page must still be open in the background for the timer to run.
 */
const KEY = "daily.restNotify";
const listeners = new Set<() => void>();
const read = () => {
  try {
    return (
      localStorage.getItem(KEY) === "on" &&
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    );
  } catch {
    return false;
  }
};
export const useRestNotify = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => false,
  );

export const canNotify = () =>
  typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;

/** Turns it on (asks for permission once) or off. Returns whether it is on. */
export async function setRestNotify(on: boolean): Promise<boolean> {
  let ok = on;
  if (on)
    ok =
      canNotify() &&
      (Notification.permission === "granted" ||
        (await Notification.requestPermission()) === "granted");
  try {
    localStorage.setItem(KEY, ok ? "on" : "off");
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
  return ok;
}

/** Starts the countdown; the returned function cancels it. */
export function scheduleRestEnd(seconds: number): () => void {
  const t = window.setTimeout(() => {
    feedback("timer");
    if (!read() || !document.hidden) return;
    void navigator.serviceWorker?.ready.then((reg) =>
      reg.showNotification("Rest is over", {
        body: "Time for your next set 💪",
        tag: "daily-rest",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
      }),
    );
  }, seconds * 1000);
  return () => window.clearTimeout(t);
}
