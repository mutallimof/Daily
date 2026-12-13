import { useEffect, useRef, useState } from "react";
import { setSkin, type SkinId } from "@/lib/skins";
import { FACES, FRAME } from "./avatars";
import { useAvatar } from "./store";
import { curtains, SWITCH_EVENT } from "./switch";
import { Sprite } from "./Sprite";

const COLOR: Record<SkinId, string> = { widgets: "#0E0E0E", voxel: "#211A42" };
const PATTERN: Record<SkinId, string> = {
  widgets: "radial-gradient(circle, #F05A28 1.5px, transparent 2px) 0 0 / 14px 14px",
  voxel:
    "linear-gradient(90deg, #2C2357 50%, transparent 50%) 0 0 / 16px 16px, linear-gradient(#2C2357 50%, transparent 50%) 0 0 / 16px 16px",
};

const PULL = 750;
const LEAVE = 550;

export function StyleCurtain() {
  const [to, setTo] = useState<SkinId | null>(null);
  const widgets = useAvatar("widgets");
  const voxel = useAvatar("voxel");
  const panel = useRef<HTMLDivElement>(null);
  const runner = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<number>(FRAME.walk[0]);

  useEffect(() => {
    const start = (e: Event) => setTo((e as CustomEvent<{ to: SkinId }>).detail.to);
    window.addEventListener(SWITCH_EVENT, start);
    curtains.mounted++;
    return () => {
      curtains.mounted--;
      window.removeEventListener(SWITCH_EVENT, start);
    };
  }, []);

  useEffect(() => {
    if (!to) return;
    window.dispatchEvent(new CustomEvent("daily:curtain", { detail: { busy: true } }));
    const t0 = performance.now();
    let raf = 0;
    let swapped = false;
    const tick = (now: number) => {
      const t = now - t0;
      const w = window.innerWidth;
      let edge: number;
      if (t < PULL) {
        const k = 1 - (1 - t / PULL) ** 2;
        edge = k * w;
        if (panel.current) panel.current.style.transform = `translateX(${-w + edge}px)`;
      } else {
        if (!swapped) {
          swapped = true;
          setSkin(to);
        }
        const k = Math.min(1, (t - PULL) / LEAVE);
        edge = w + k * w;
        if (panel.current) panel.current.style.transform = `translateX(${k * w}px)`;
      }
      if (runner.current) runner.current.style.transform = `translateX(${edge - 40}px)`;
      setFrame(FRAME.walk[Math.floor(t / 90) % 4]!);
      if (t < PULL + LEAVE) raf = requestAnimationFrame(tick);
      else {
        setTo(null);
        window.dispatchEvent(new CustomEvent("daily:curtain", { detail: { busy: false } }));
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);

  if (!to) return null;
  const avatar = to === "voxel" ? voxel : widgets;
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
      <div
        ref={panel}
        className="absolute inset-0"
        style={{ background: `${PATTERN[to]}, ${COLOR[to]}`, transform: "translateX(-100%)" }}
      />
      <div ref={runner} className="absolute bottom-[38%] left-0 h-28 w-28">
        <Sprite
          avatar={avatar}
          skin={to}
          frame={frame}
          className="h-full w-full"
          flip={FACES[to] !== 1}
        />
      </div>
    </div>
  );
}
