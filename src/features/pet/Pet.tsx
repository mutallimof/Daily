import { useEffect, useRef, useState } from "react";
import { useLocation, useRouter } from "@tanstack/react-router";
import { useSkin, type SkinId } from "@/lib/skins";
import { feedback } from "@/lib/feedback";
import { FACES, FRAME, FRAMES, headOf, sheetUrl, type Avatar } from "./avatars";
import { Hat } from "./Hat";
import { useAvatar, useBirthday, useWalking, type PetEvent } from "./store";
import { hatFor, type Hat as HatKind, type Mood, type Tip } from "./tips";
import { usePetTips } from "./usePetTips";

/**
 * Your avatar, the one character on screen. It stands in its spot on each page (an element marked data-pet-home,
 * drawn at that size), then wanders: it hops onto cards (data-pet-perch) and walks along their top edge, sits on
 * the edge, hangs from a card's bottom, jumps from card to card, walks the dock and climbs the screen edge.
 * It gives tips, naps when nothing happens, cheers when you finish something and eats what you cook.
 * Drag it (or press and hold) and it dangles; let go and it falls and bounces.
 */
const SIZE = 64;
const SPEED = 90; // px per second
const GRAVITY = 2200;
const NAP_AFTER = 40_000;
const TIP_EVERY = 35_000;
const SHOWN_KEY = "daily.pet.shown";

type Edge = "top" | "home" | "hang";
type On = { el: Element; edge: Edge; dx: number; walkTo: number | null; sit: boolean };
type Mode = "idle" | "walk" | "sit" | "cheer" | "drag" | "fall" | "climb" | "hop" | "on";
type State = {
  mode: Mode;
  x: number;
  y: number;
  vy: number;
  dir: 1 | -1;
  t: number;
  target: number;
  next: number;
  lastInput: number;
  on: On | null;
  hop: { x0: number; y0: number; s0: number; to: On | { ground: number }; then: Mode } | null;
  climbTo: number;
  side: 1 | -1;
  climbWhenThere: boolean;
  swing: number;
  lastPx: number;
  nextTip: number;
  scale: number;
  asleep: boolean;
  napUntil: number;
};

type Bubble = { text: string; href?: string };

/** Tips already shown today, so it does not repeat itself. */
function shownToday(): Set<string> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SHOWN_KEY) ?? "{}") as {
      day?: string;
      ids?: string[];
    };
    return raw.day === new Date().toDateString() ? new Set(raw.ids ?? []) : new Set();
  } catch {
    return new Set();
  }
}
function markShown(id: string) {
  try {
    sessionStorage.setItem(
      SHOWN_KEY,
      JSON.stringify({ day: new Date().toDateString(), ids: [...shownToday(), id] }),
    );
  } catch {
    /* storage blocked */
  }
}

const isMobile = () => window.innerWidth < 768;
/**
 * Where the avatar's feet go: on top of the dock, or on top of a bar that floats above it (an element marked
 * data-pet-floor, like the workout's Finish bar), so it never stands in front of the buttons.
 */
function ground(): number {
  const floors = [...document.querySelectorAll("[data-pet-floor]")]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0 && r.top > window.innerHeight / 2)
    .map((r) => r.top);
  if (!isMobile())
    return floors.length ? Math.max(4, window.innerHeight - Math.min(...floors) - 6) : 4;
  const dock = document.querySelector('nav[aria-label="Main"]')?.getBoundingClientRect().top;
  const top = Math.min(...floors, ...(dock ? [dock] : []));
  return Number.isFinite(top) ? Math.max(0, window.innerHeight - top - 6) : 76;
}
function tabX(): number | null {
  if (!isMobile()) return null;
  const r = document
    .querySelector('nav[aria-label="Main"] a[aria-current="page"]')
    ?.getBoundingClientRect();
  return r ? r.left + r.width / 2 : null;
}
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clampX = (x: number) => Math.min(window.innerWidth - SIZE / 2, Math.max(SIZE / 2, x));
const visibleTop = (r: DOMRect) =>
  r.width > SIZE && r.top > 70 && r.top < window.innerHeight - ground() - SIZE * 1.4;

/**
 * Everything it can stand on: cards marked for it, plus any card (.tile), page title or section heading in the page.
 * Mark an element data-pet-no-perch to keep it off.
 */
const PERCH = "[data-pet-perch], main .tile, main h1, main h2";
const allPerches = () =>
  [...document.querySelectorAll(PERCH)].filter(
    (el) => !el.closest("[data-pet-no-perch], [role=dialog]"),
  );
const recent: Element[] = [];
function perches(except: Element | null): Element[] {
  const seen = allPerches().filter((el) => el !== except && visibleTop(el.getBoundingClientRect()));
  // somewhere new first: the last three spots only when there is nothing else
  const fresh = seen.filter((el) => !recent.includes(el));
  return fresh.length ? fresh : seen;
}
/** Picks a spot and remembers it, so it moves around the page instead of going back and forth. */
function pickPerch(spots: Element[]): Element {
  const el = spots[Math.floor(Math.random() * spots.length)]!;
  recent.unshift(el);
  recent.length = Math.min(recent.length, 3);
  return el;
}
/** The page's spot for the avatar: the biggest one that is on screen. */
function homeSpot(): Element | null {
  let best: Element | null = null;
  let area = 0;
  for (const el of document.querySelectorAll("[data-pet-home]")) {
    const r = el.getBoundingClientRect();
    const a = r.width * r.height;
    if (r.width > 0 && r.bottom > 80 && r.top < window.innerHeight - ground() - 20 && a > area) {
      best = el;
      area = a;
    }
  }
  return best;
}

/** Where an anchored avatar stands: x of its centre, y of its feet above the bottom of the window, and its size. */
function anchorPoint(on: On): { x: number; y: number; scale: number } | null {
  if (!on.el.isConnected) return null;
  const r = on.el.getBoundingClientRect();
  if (r.width === 0) return null;
  const H = window.innerHeight;
  if (on.edge === "home") {
    if (r.bottom < 60 || r.top > H - ground()) return null;
    const scale = Math.max(0.7, Math.min(2.6, r.height / SIZE));
    return { x: r.left + r.width / 2, y: H - r.bottom, scale };
  }
  if (r.top < 60 || r.top > H - ground() - SIZE * 0.8) return null;
  const x = clampX(r.left + Math.min(Math.max(on.dx, SIZE / 2), r.width - SIZE / 2));
  if (on.edge === "hang") return { x, y: H - r.bottom + 10 - SIZE, scale: 1 };
  return { x, y: H - r.top - 3, scale: 1 };
}

export function Pet() {
  const skin = useSkin();
  const avatar = useAvatar(skin);
  const walking = useWalking();
  const [hidden, setHidden] = useState(false);
  const tips = usePetTips();
  const birthday = useBirthday();
  const hat = hatFor(new Date(), birthday);

  useEffect(() => {
    const curtain = (e: Event) => setHidden((e as CustomEvent<{ busy: boolean }>).detail.busy);
    window.addEventListener("daily:curtain", curtain);
    return () => window.removeEventListener("daily:curtain", curtain);
  }, []);

  // Off, or reduced motion: the avatar just stands still in its spot on each page (see MyAvatar).
  if (!walking || hidden) return null;
  return <Walker key={skin + avatar.id} avatar={avatar} skin={skin} tips={tips} hat={hat} />;
}

function Walker({
  avatar,
  skin,
  tips,
  hat,
}: {
  avatar: Avatar;
  skin: SkinId;
  tips: Tip[];
  hat: HatKind;
}) {
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const zzz = useRef<HTMLSpanElement>(null);
  const talk = useRef<HTMLDivElement>(null);
  const s = useRef<State | null>(null);
  const pathname = useLocation({ select: (l) => l.pathname });
  const router = useRouter();
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [treat, setTreat] = useState<string | null>(null);
  const tipsRef = useRef(tips);
  tipsRef.current = tips;
  const bubbleTimer = useRef(0);
  const say = useRef((b: Bubble, ms = 6000) => {
    setBubble(b);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), ms);
  });
  const goHome = useRef<() => void>(() => {});
  useEffect(() => () => window.clearTimeout(bubbleTimer.current), []);
  const [head] = useState(() => headOf(avatar));

  // A new page: go to its spot (after it has drawn), else to the tab that was opened.
  useEffect(() => {
    const t = window.setTimeout(() => goHome.current(), 350);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    const now = performance.now();
    const st: State = {
      mode: "idle",
      x: tabX() ?? window.innerWidth - 90,
      y: ground(),
      vy: 0,
      dir: -1,
      t: 0,
      target: 0,
      next: now + 4000,
      lastInput: now,
      on: null,
      hop: null,
      climbTo: 0,
      side: 1,
      climbWhenThere: false,
      swing: 0,
      lastPx: 0,
      nextTip: now + 9000,
      scale: 1,
      asleep: false,
      napUntil: 0,
    };
    s.current = st;
    let raf = 0;
    let last = now;

    const set = (mode: Mode, now: number) => {
      st.mode = mode;
      st.t = 0;
      if (mode === "idle" || mode === "sit" || mode === "on") st.next = now + rand(3500, 8000);
    };
    const walkTo = (x: number, now: number) => {
      st.on = null;
      st.target = clampX(x);
      if (Math.abs(st.target - st.x) < 4) return set("idle", now);
      st.dir = st.target > st.x ? 1 : -1;
      set("walk", now);
    };
    const hopTo = (to: On | { ground: number }, now: number) => {
      st.hop = { x0: st.x, y0: st.y, s0: st.scale, to, then: "ground" in to ? "idle" : "on" };
      st.on = null;
      set("hop", now);
      feedback("tap");
    };
    const hopTarget = (h: NonNullable<State["hop"]>) => {
      if ("ground" in h.to) return { x: clampX(h.to.ground), y: ground(), scale: 1 };
      return anchorPoint(h.to);
    };
    const fall = () => {
      st.on = null;
      st.mode = "fall";
      st.vy = 0;
      st.t = 0;
    };
    const perchOn = (el: Element, edge: Edge): On => {
      const r = el.getBoundingClientRect();
      const dx = Math.min(Math.max(st.x - r.left, SIZE / 2), r.width - SIZE / 2);
      return { el, edge, dx: Number.isFinite(dx) ? dx : r.width / 2, walkTo: null, sit: false };
    };
    goHome.current = () => {
      if (st.mode === "drag") return;
      const now = performance.now();
      st.asleep = false;
      const home = homeSpot();
      if (home) return hopTo({ el: home, edge: "home", dx: 0, walkTo: null, sit: false }, now);
      if (st.on || st.mode === "climb" || st.mode === "hop") return fall();
      walkTo(tabX() ?? rand(80, window.innerWidth - 80), now);
    };
    goHome.current();

    const tick = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      step(dt, time);
      draw();
      raf = requestAnimationFrame(tick);
    };

    let cheerUntil = 0;
    const act = (mood: Mood | "treat", now: number) => {
      if (st.mode === "drag") return;
      st.asleep = false;
      if (mood === "yawn") st.napUntil = now + 2600;
      else if (mood === "sniff")
        rig.current?.animate(
          [
            { translate: "0 0" },
            { translate: "-3px 0" },
            { translate: "3px 0" },
            { translate: "0 0" },
          ],
          { duration: 300, iterations: 3 },
        );
      else if (mood !== "idle") {
        if (st.mode === "climb" || st.mode === "hop") fall();
        if (st.on?.edge === "hang") fall();
        if (st.on) {
          st.on.walkTo = null;
          st.t = 0;
          st.napUntil = 0;
          st.on.sit = false;
          st.next = now + 1600;
          cheerUntil = now + 1600;
        } else set("cheer", now);
      }
    };
    const tip = (now: number) => {
      st.nextTip = now + TIP_EVERY;
      const seen = shownToday();
      const t = tipsRef.current.find((x) => !seen.has(x.id));
      if (!t) return;
      markShown(t.id);
      say.current({ text: t.text, href: t.href });
      act(t.mood, now);
    };

    /** What to do next when standing somewhere. */
    const think = (now: number) => {
      const r = Math.random();
      const on = st.on;
      if (on?.edge === "hang") return fall();
      if (on?.edge === "home") {
        // leave the spot for a while, then come back on the next page
        const spots = perches(on.el);
        if (spots.length && r < 0.7) return hopTo(perchOn(pickPerch(spots), "top"), now);
        return hopTo({ ground: st.x + rand(-80, 80) }, now);
      }
      if (on) {
        const w = on.el.getBoundingClientRect().width;
        if (r < 0.4) {
          on.walkTo = rand(SIZE / 2, Math.max(SIZE / 2, w - SIZE / 2));
          on.sit = false;
          st.dir = on.walkTo > on.dx ? 1 : -1;
        } else if (r < 0.55) on.sit = true;
        else if (r < 0.65) st.on = { ...on, edge: "hang", sit: false, walkTo: null };
        else if (r < 0.88) {
          const spots = perches(on.el);
          if (spots.length) hopTo(perchOn(pickPerch(spots), "top"), now);
          else hopTo({ ground: st.x + rand(-60, 60) }, now);
          return;
        } else if (r < 0.95) {
          const home = homeSpot();
          if (home) return hopTo({ el: home, edge: "home", dx: 0, walkTo: null, sit: false }, now);
          return hopTo({ ground: st.x + rand(-60, 60) }, now);
        } else return hopTo({ ground: st.x + rand(-60, 60) }, now);
        st.next = now + rand(3000, 7000);
        return;
      }
      // on the ground
      const spots = perches(null);
      if (r < 0.5 && spots.length) return hopTo(perchOn(pickPerch(spots), "top"), now);
      if (r < 0.62) {
        const home = homeSpot();
        if (home) return hopTo({ el: home, edge: "home", dx: 0, walkTo: null, sit: false }, now);
      }
      if (r < 0.8) return walkTo(rand(40, window.innerWidth - 40), now);
      if (r < 0.88) {
        st.side = st.x > window.innerWidth / 2 ? 1 : -1;
        st.climbTo = rand(window.innerHeight * 0.35, window.innerHeight * 0.65);
        st.climbWhenThere = true;
        return walkTo(st.side === 1 ? window.innerWidth : 0, now);
      }
      set("sit", now);
    };

    const step = (dt: number, now: number) => {
      st.t += dt;
      const g = ground();
      let wantScale = 1;
      switch (st.mode) {
        case "walk":
          st.x += st.dir * SPEED * dt;
          st.y = g;
          if ((st.dir === 1 && st.x >= st.target) || (st.dir === -1 && st.x <= st.target)) {
            st.x = st.target;
            if (st.climbWhenThere) {
              st.climbWhenThere = false;
              set("climb", now);
            } else set(Math.random() < 0.3 ? "sit" : "idle", now);
          }
          break;
        case "on": {
          const on = st.on!;
          if (on.walkTo != null) {
            const d = on.walkTo - on.dx;
            const stepPx = SPEED * 0.6 * dt;
            if (Math.abs(d) <= stepPx) {
              on.dx = on.walkTo;
              on.walkTo = null;
              on.sit = Math.random() < 0.5;
              st.next = now + rand(3000, 7000);
            } else on.dx += Math.sign(d) * stepPx;
          }
          const p = anchorPoint(on);
          if (!p) {
            fall();
            break;
          }
          st.x = p.x;
          st.y = p.y;
          wantScale = p.scale;
          if (!st.asleep && now - st.lastInput > NAP_AFTER && on.edge !== "hang") st.asleep = true;
          if (!st.asleep && now > st.nextTip) tip(now);
          else if (!st.asleep && now > st.next && on.walkTo == null) think(now);
          break;
        }
        case "hop": {
          const h = st.hop!;
          const end = hopTarget(h);
          if (!end) {
            fall();
            break;
          }
          const k = Math.min(1, st.t / 0.6);
          const e = k * k * (3 - 2 * k);
          st.x = h.x0 + (end.x - h.x0) * e;
          st.y =
            h.y0 +
            (end.y - h.y0) * e +
            Math.sin(k * Math.PI) * Math.max(70, Math.abs(end.y - h.y0) * 0.35);
          st.scale = h.s0 + (end.scale - h.s0) * e;
          wantScale = st.scale;
          st.dir = end.x >= h.x0 ? 1 : -1;
          if (k >= 1) {
            if ("ground" in h.to) set("idle", now);
            else {
              st.on = h.to;
              set("on", now);
              if (h.to.edge === "home") st.next = now + rand(9000, 16000);
            }
            body.current?.animate([{ transform: "scale(1.12,0.85)" }, { transform: "scale(1)" }], {
              duration: 220,
              easing: "ease-out",
            });
          }
          break;
        }
        case "climb":
          st.x = st.side === 1 ? window.innerWidth - SIZE / 2 + 8 : SIZE / 2 - 8;
          st.y += 50 * dt;
          if (st.y >= st.climbTo) {
            fall();
            st.vy = 200;
            st.x -= st.side * 30;
          }
          break;
        case "fall":
          st.vy -= GRAVITY * dt;
          st.y += st.vy * dt;
          if (st.y <= g) {
            st.y = g;
            if (st.vy < -380) st.vy = -st.vy * 0.35;
            else {
              st.vy = 0;
              set("idle", now);
              feedback("drop");
              body.current?.animate([{ transform: "scale(1.15,0.8)" }, { transform: "scale(1)" }], {
                duration: 260,
                easing: "ease-out",
              });
            }
          }
          break;
        case "cheer":
          st.y = g;
          if (st.t > 1.6) set("idle", now);
          break;
        case "drag":
          st.swing *= 0.9;
          break;
        default:
          st.y = g;
          if (!st.asleep && now - st.lastInput > NAP_AFTER) st.asleep = true;
          else if (!st.asleep && now > st.nextTip) tip(now);
          else if (!st.asleep && now > st.next) think(now);
      }
      if (st.mode !== "hop") st.scale += (wantScale - st.scale) * Math.min(1, dt * 8);
    };

    const draw = () => {
      const el = box.current;
      const b = body.current;
      if (!el || !b) return;
      const now = performance.now();
      let frame: number = FRAME.idle;
      let rot = 0;
      let lift = 0;
      const on = st.on;
      const cheering = st.mode === "cheer" || (st.mode === "on" && now < cheerUntil);
      const napping = st.asleep || now < st.napUntil;
      if (st.mode === "walk" || st.mode === "climb" || (st.mode === "on" && on?.walkTo != null))
        frame = FRAME.walk[Math.floor(st.t * 8) % 4]!;
      else if (st.mode === "drag" || (st.mode === "fall" && st.vy < -60) || on?.edge === "hang") {
        frame = FRAME.dangle;
        if (st.mode === "drag")
          rot = Math.max(-30, Math.min(30, st.swing)) + Math.sin(st.t * 5) * 6;
        else if (on?.edge === "hang") rot = Math.sin(st.t * 2.4) * 8;
      } else if (cheering) {
        frame = FRAME.cheer;
        lift = Math.abs(Math.sin(st.t * 7)) * 16 * st.scale;
      } else if (napping) frame = FRAME.sleep;
      else if (st.mode === "sit" || on?.sit) frame = FRAME.sit;
      else if (st.mode === "hop") frame = FRAME.walk[1];
      if (st.mode === "climb") rot = st.side === 1 ? -90 : 90;
      el.style.transform = `translate3d(${st.x - SIZE / 2}px, ${-(st.y + lift)}px, 0)`;
      b.style.backgroundPosition = `${(frame / (FRAMES - 1)) * 100}% 0`;
      const r = rig.current;
      if (r) {
        const hangs = st.mode === "drag" || on?.edge === "hang";
        r.style.transformOrigin = hangs ? "50% 0" : "50% 100%";
        r.style.transform = `scale(${st.scale}) rotate(${rot}deg) scaleX(${st.dir * FACES[skin]})`;
      }
      if (zzz.current) {
        zzz.current.style.opacity = napping && !cheering ? "1" : "0";
        zzz.current.style.translate = `0 ${-(st.scale - 1) * SIZE}px`;
      }
      if (talk.current) talk.current.style.translate = `0 ${-(st.scale - 1) * SIZE}px`;
    };

    const input = () => {
      st.lastInput = performance.now();
      st.asleep = false;
    };
    const onEvent = (e: Event) => {
      const d = (e as CustomEvent<PetEvent | undefined>).detail;
      const now = performance.now();
      st.lastInput = now;
      if (d?.text) say.current({ text: d.text }, 4000);
      if (d?.mood === "treat" && d.treat) {
        setTreat(d.treat);
        window.setTimeout(() => setTreat(null), 900);
        window.setTimeout(() => act("cheer", performance.now()), 850);
        return;
      }
      act(d?.mood === "treat" ? "cheer" : (d?.mood ?? "cheer"), now);
    };
    const resize = () => {
      st.x = clampX(st.x);
    };
    window.addEventListener("pointerdown", input, { passive: true });
    window.addEventListener("keydown", input);
    window.addEventListener("scroll", input, { passive: true });
    window.addEventListener("daily:pet", onEvent);
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", input);
      window.removeEventListener("keydown", input);
      window.removeEventListener("scroll", input);
      window.removeEventListener("daily:pet", onEvent);
      window.removeEventListener("resize", resize);
    };
  }, [skin]);

  // Picking it up: drag at once, or press and hold. A tap makes it jump for joy.
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    let start: { x: number; y: number } | null = null;
    let hold = 0;
    const place = (e: PointerEvent) => {
      const st = s.current!;
      st.swing += (e.clientX - st.lastPx) * 1.2;
      st.lastPx = e.clientX;
      st.x = clampX(e.clientX);
      st.y = window.innerHeight - e.clientY - SIZE + 10;
    };
    const lift = (e: PointerEvent) => {
      const st = s.current;
      if (!st) return;
      st.on = null;
      st.climbWhenThere = false;
      st.asleep = false;
      st.scale = 1;
      feedback("pick");
      st.mode = "drag";
      st.t = 0;
      st.lastPx = e.clientX;
      place(e);
    };
    const down = (e: PointerEvent) => {
      start = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
      hold = window.setTimeout(() => lift(e), 280);
    };
    const move = (e: PointerEvent) => {
      const st = s.current;
      if (!start || !st) return;
      if (st.mode === "drag") place(e);
      else if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
        window.clearTimeout(hold);
        lift(e);
      }
    };
    const up = () => {
      window.clearTimeout(hold);
      const st = s.current;
      if (!start || !st) return;
      start = null;
      if (st.mode === "drag") {
        feedback("drop");
        // dropped onto a card? stand on it
        const spot = allPerches().find((p) => {
          const r = p.getBoundingClientRect();
          const feet = window.innerHeight - st.y;
          return (
            st.x > r.left &&
            st.x < r.right &&
            feet > r.top - 30 &&
            feet < r.top + 40 &&
            visibleTop(r)
          );
        });
        if (spot) {
          const r = spot.getBoundingClientRect();
          st.on = { el: spot, edge: "top", dx: st.x - r.left, walkTo: null, sit: false };
          st.mode = "on";
          st.t = 0;
          st.next = performance.now() + 4000;
        } else {
          st.mode = "fall";
          st.vy = 0;
          st.t = 0;
        }
      } else window.dispatchEvent(new CustomEvent("daily:pet", { detail: { mood: "cheer" } }));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      window.clearTimeout(hold);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <div
      ref={box}
      className="pointer-events-none fixed bottom-0 left-0 z-40 h-16 w-16 will-change-transform"
    >
      <span
        ref={zzz}
        aria-hidden="true"
        className="px-font absolute -top-3 right-0 text-sm font-bold text-muted-foreground opacity-0 transition-opacity duration-500 motion-safe:animate-[skin-bob_2s_ease-in-out_infinite]"
      >
        z<sup>z</sup>
      </span>
      <div ref={rig} className="absolute inset-0" aria-hidden="true">
        <span
          ref={body}
          className="pointer-events-auto absolute inset-0 cursor-grab touch-none select-none bg-no-repeat active:cursor-grabbing"
          style={{
            backgroundImage: `url(${sheetUrl(skin, avatar)})`,
            backgroundSize: `${FRAMES * 100}% 100%`,
            filter: avatar.filter,
          }}
        />
        {hat && <Hat kind={hat} x={head[0]} y={head[1]} />}
      </div>
      <div ref={talk} className="absolute inset-x-0 bottom-full">
        {bubble && (
          <button
            type="button"
            onClick={() => {
              setBubble(null);
              if (bubble.href) router.history.push(bubble.href);
            }}
            className="pointer-events-auto absolute bottom-1 left-1/2 w-max max-w-[13rem] -translate-x-1/2 animate-pop rounded-2xl border bg-card px-3 py-2 text-left text-xs font-semibold leading-snug text-card-foreground shadow-pop"
          >
            {bubble.text}
            {bubble.href && <span className="ml-1 text-primary-ink">→</span>}
            <span
              className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r bg-card"
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      {treat && (
        <img
          src={treat}
          alt=""
          aria-hidden="true"
          className="absolute left-1/2 top-0 h-12 w-12 -translate-x-1/2"
          style={{ animation: "pet-treat 0.9s ease-in forwards" }}
        />
      )}
    </div>
  );
}
