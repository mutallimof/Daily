import { useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { useSkin, type SkinId } from "@/lib/skins";
import { FACES, FRAME, FRAMES, sheetUrl, type Avatar } from "./avatars";
import { useAvatar, usePetOn } from "./store";
import { Sprite } from "./Sprite";

/**
 * The walking pet: your avatar lives on the dock. It walks to the tab you open, sits on cards marked
 * data-pet-perch, climbs the screen edge, naps when nothing happens, and cheers when you finish something.
 * Pick it up (drag, or press and hold) and it dangles; let go and it falls and bounces.
 */
const SIZE = 64;
const SPEED = 90; // px per second
const GRAVITY = 2200;
const NAP_AFTER = 40_000;

type Mode =
  "idle" | "walk" | "sit" | "sleep" | "cheer" | "drag" | "fall" | "climb" | "hop" | "perch";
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
  perch: Element | null;
  perchDx: number;
  hop: { x0: number; y0: number; x1: number; y1: number; then: Mode } | null;
  climbTo: number;
  side: 1 | -1;
  pending: number | null;
  swing: number;
  lastPx: number;
};

const isMobile = () => window.innerWidth < 768;
function ground(): number {
  if (!isMobile()) return 4;
  const dock = document.querySelector('nav[aria-label="Main"]');
  const top = dock?.getBoundingClientRect().top;
  return top ? Math.max(0, window.innerHeight - top - 6) : 76;
}
function tabX(): number | null {
  if (!isMobile()) return null;
  const a = document.querySelector('nav[aria-label="Main"] a[aria-current="page"]');
  const r = a?.getBoundingClientRect();
  return r ? r.left + r.width / 2 : null;
}
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clampX = (x: number) => Math.min(window.innerWidth - SIZE / 2, Math.max(SIZE / 2, x));
function perches(): Element[] {
  return [...document.querySelectorAll("[data-pet-perch]")].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > SIZE && r.top > 90 && r.top < window.innerHeight - ground() - SIZE * 1.5;
  });
}

export function Pet() {
  const skin = useSkin();
  const avatar = useAvatar(skin);
  const on = usePetOn();
  const [reduced, setReduced] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    const curtain = (e: Event) => setHidden((e as CustomEvent<{ busy: boolean }>).detail.busy);
    window.addEventListener("daily:curtain", curtain);
    return () => {
      mq.removeEventListener("change", update);
      window.removeEventListener("daily:curtain", curtain);
    };
  }, []);

  if (!on || hidden) return null;
  if (reduced)
    return (
      <div
        className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 md:bottom-3"
        aria-hidden="true"
      >
        <Sprite
          avatar={avatar}
          skin={skin}
          frame={FRAME.idle}
          className="h-14 w-14"
          flip={FACES[skin] === 1}
        />
      </div>
    );
  return <Walker key={skin + avatar.id} avatar={avatar} skin={skin} />;
}

function Walker({ avatar, skin }: { avatar: Avatar; skin: SkinId }) {
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const zzz = useRef<HTMLSpanElement>(null);
  const s = useRef<State | null>(null);
  const pathname = useLocation({ select: (l) => l.pathname });

  // Walk to the tab that was opened.
  useEffect(() => {
    const st = s.current;
    if (!st) return;
    const x = tabX() ?? rand(80, window.innerWidth - 80);
    if (st.mode === "perch" || st.mode === "climb" || st.mode === "hop") {
      st.mode = "fall";
      st.vy = 0;
      st.pending = x;
    } else if (st.mode !== "drag" && st.mode !== "fall") {
      st.pending = null;
      go(st, x);
    }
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
      next: now + 2500,
      lastInput: now,
      perch: null,
      perchDx: 0,
      hop: null,
      climbTo: 0,
      side: 1,
      pending: null,
      swing: 0,
      lastPx: 0,
    };
    s.current = st;
    let raf = 0;
    let last = now;

    const tick = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      step(st, dt, time);
      draw(st);
      raf = requestAnimationFrame(tick);
    };

    const step = (st: State, dt: number, now: number) => {
      st.t += dt;
      const g = ground();
      switch (st.mode) {
        case "walk": {
          st.x += st.dir * SPEED * dt;
          st.y = g;
          if ((st.dir === 1 && st.x >= st.target) || (st.dir === -1 && st.x <= st.target)) {
            st.x = st.target;
            setMode(st, st.pending !== -1 && Math.random() < 0.3 ? "sit" : "idle", now);
          }
          break;
        }
        case "perch": {
          const r = st.perch?.getBoundingClientRect();
          if (!r || r.top < 70 || r.top > window.innerHeight - g - SIZE) {
            st.perch = null;
            st.mode = "fall";
            st.vy = 0;
            break;
          }
          st.x = clampX(r.left + st.perchDx);
          st.y = window.innerHeight - r.top - 6;
          if (now > st.next) {
            st.perch = null;
            st.mode = "fall";
            st.vy = 120;
          }
          break;
        }
        case "hop": {
          const h = st.hop!;
          const k = Math.min(1, st.t / 0.65);
          st.x = h.x0 + (h.x1 - h.x0) * k;
          st.y = h.y0 + (h.y1 - h.y0) * k + Math.sin(k * Math.PI) * 90;
          if (k >= 1) setMode(st, h.then, now);
          break;
        }
        case "climb": {
          st.x = st.side === 1 ? window.innerWidth - SIZE / 2 + 8 : SIZE / 2 - 8;
          st.y += 50 * dt;
          if (st.y >= st.climbTo) {
            st.mode = "fall";
            st.vy = 200;
            st.x -= st.side * 30;
          }
          break;
        }
        case "fall": {
          st.vy -= GRAVITY * dt;
          st.y += st.vy * dt;
          if (st.y <= g) {
            st.y = g;
            if (st.vy < -380) st.vy = -st.vy * 0.35;
            else {
              st.vy = 0;
              setMode(st, "idle", now);
              body.current?.animate([{ transform: "scale(1.15,0.8)" }, { transform: "scale(1)" }], {
                duration: 260,
                easing: "ease-out",
              });
              if (st.pending != null) {
                go(st, st.pending);
                st.pending = null;
              }
            }
          }
          break;
        }
        case "cheer":
          if (st.t > 1.6) setMode(st, "idle", now);
          break;
        case "drag":
          st.swing *= 0.9;
          break;
        default: {
          st.y = g;
          if (st.mode !== "sleep" && now - st.lastInput > NAP_AFTER) setMode(st, "sleep", now);
          else if (st.mode !== "sleep" && now > st.next) think(st, now);
        }
      }
    };

    const think = (st: State, now: number) => {
      const r = Math.random();
      const spots = perches();
      if (r < 0.4) go(st, rand(40, window.innerWidth - 40));
      else if (r < 0.55) setMode(st, "sit", now);
      else if (r < 0.8 && spots.length) {
        const el = spots[Math.floor(Math.random() * spots.length)]!;
        const rect = el.getBoundingClientRect();
        st.perch = el;
        st.perchDx = rand(SIZE / 2, Math.max(SIZE / 2, rect.width - SIZE / 2));
        st.hop = {
          x0: st.x,
          y0: st.y,
          x1: clampX(rect.left + st.perchDx),
          y1: window.innerHeight - rect.top - 6,
          then: "perch",
        };
        st.dir = st.hop.x1 >= st.x ? 1 : -1;
        setMode(st, "hop", now);
        st.next = now + rand(6000, 12000);
        return;
      } else if (r < 0.9) {
        st.side = st.x > window.innerWidth / 2 ? 1 : -1;
        st.climbTo = rand(window.innerHeight * 0.35, window.innerHeight * 0.65);
        go(st, st.side === 1 ? window.innerWidth - SIZE / 2 : SIZE / 2);
        st.pending = -1; // climb when there
        return;
      }
      st.next = now + rand(4000, 9000);
    };

    const draw = (st: State) => {
      const el = box.current;
      const b = body.current;
      if (!el || !b) return;
      let frame: number = FRAME.idle;
      let rot = 0;
      let lift = 0;
      if (st.mode === "walk" || st.mode === "climb") frame = FRAME.walk[Math.floor(st.t * 8) % 4]!;
      else if (st.mode === "sit" || st.mode === "perch") frame = FRAME.sit;
      else if (st.mode === "sleep") frame = FRAME.sleep;
      else if (st.mode === "cheer") {
        frame = FRAME.cheer;
        lift = Math.abs(Math.sin(st.t * 7)) * 16;
      } else if (st.mode === "drag" || (st.mode === "fall" && st.vy < -60)) {
        frame = FRAME.dangle;
        rot =
          st.mode === "drag" ? Math.max(-30, Math.min(30, st.swing)) + Math.sin(st.t * 5) * 6 : 0;
      } else if (st.mode === "hop") frame = FRAME.walk[1];
      if (st.mode === "climb") rot = st.side === 1 ? -90 : 90;
      const flip = st.dir * FACES[skin];
      el.style.transform = `translate3d(${st.x - SIZE / 2}px, ${-(st.y + lift)}px, 0)`;
      b.style.backgroundPosition = `${(frame / (FRAMES - 1)) * 100}% 0`;
      b.style.transform = `rotate(${rot}deg) scaleX(${flip})`;
      b.style.transformOrigin = st.mode === "drag" ? "50% 0" : "50% 100%";
      if (zzz.current) zzz.current.style.opacity = st.mode === "sleep" ? "1" : "0";
    };

    const input = () => {
      st.lastInput = performance.now();
      if (st.mode === "sleep") setMode(st, "idle", st.lastInput);
    };
    const cheer = () => {
      if (st.mode === "drag") return;
      if (st.mode === "perch" || st.mode === "climb") st.perch = null;
      st.y = ground();
      setMode(st, "cheer", performance.now());
    };
    const resize = () => {
      st.x = clampX(st.x);
    };
    window.addEventListener("pointerdown", input, { passive: true });
    window.addEventListener("keydown", input);
    window.addEventListener("scroll", input, { passive: true });
    window.addEventListener("daily:pet", cheer);
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", input);
      window.removeEventListener("keydown", input);
      window.removeEventListener("scroll", input);
      window.removeEventListener("daily:pet", cheer);
      window.removeEventListener("resize", resize);
    };
  }, [skin]);

  // Picking it up: drag at once, or press and hold.
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    let start: { x: number; y: number; id: number } | null = null;
    let hold = 0;
    const lift = (e: PointerEvent) => {
      const st = s.current;
      if (!st) return;
      st.perch = null;
      st.pending = null;
      st.mode = "drag";
      st.t = 0;
      st.lastPx = e.clientX;
      place(e);
    };
    const place = (e: PointerEvent) => {
      const st = s.current!;
      st.swing += (e.clientX - st.lastPx) * 1.2;
      st.lastPx = e.clientX;
      st.x = clampX(e.clientX);
      st.y = window.innerHeight - e.clientY - SIZE + 10;
    };
    const down = (e: PointerEvent) => {
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      el.setPointerCapture(e.pointerId);
      hold = window.setTimeout(() => lift(e), 280);
    };
    const move = (e: PointerEvent) => {
      const st = s.current;
      if (!start || !st) return;
      if (st.mode === "drag") place(e);
      else if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
        clearTimeout(hold);
        lift(e);
      }
    };
    const up = () => {
      clearTimeout(hold);
      const st = s.current;
      if (!start || !st) return;
      start = null;
      if (st.mode === "drag") {
        st.mode = "fall";
        st.vy = 0;
        st.t = 0;
      } else {
        st.mode = "cheer";
        st.t = 0.8; // a short hop when tapped
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      clearTimeout(hold);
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
      aria-hidden="true"
    >
      <span
        ref={zzz}
        className="px-font absolute -top-3 right-0 text-sm font-bold text-muted-foreground opacity-0 transition-opacity duration-500 motion-safe:animate-[skin-bob_2s_ease-in-out_infinite]"
      >
        z<sup>z</sup>
      </span>
      <span
        ref={body}
        className="pointer-events-auto absolute inset-0 cursor-grab touch-none select-none bg-no-repeat active:cursor-grabbing"
        style={{
          backgroundImage: `url(${sheetUrl(skin, avatar)})`,
          backgroundSize: `${FRAMES * 100}% 100%`,
          filter: avatar.filter,
        }}
      />
    </div>
  );
}

function setMode(st: State, mode: Mode, now: number) {
  st.mode = mode;
  st.t = 0;
  if (mode === "idle" || mode === "sit") st.next = now + rand(3500, 8000);
  if (mode === "idle" && st.pending === -1) {
    st.pending = null;
    st.mode = "climb";
    st.y = ground();
  }
}

function go(st: State, x: number) {
  st.target = clampX(x);
  if (Math.abs(st.target - st.x) < 4) {
    setMode(st, "idle", performance.now());
    return;
  }
  st.dir = st.target > st.x ? 1 : -1;
  st.mode = "walk";
  st.t = 0;
}
