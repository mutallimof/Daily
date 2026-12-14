import { useEffect, useRef, useState } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useSkin, type SkinId } from "@/lib/skins";
import { foodArt } from "@/features/skins/art";
import { FRAMES, sheetUrl, type Avatar } from "@/features/pet/avatars";
import { useAvatar } from "@/features/pet/store";
import { weekBounds, weekRecap, type Recap } from "./recap";

const recapQuery = queryOptions({
  queryKey: ["gym", "recap"],
  queryFn: async () => {
    const since = new Date(weekBounds(new Date()).from.getTime() - 7 * 86_400_000).toISOString();
    const me = (await supabase.auth.getSession()).data.session?.user.id ?? "";
    const [logs, cooked] = await Promise.all([
      supabase.from("workout_logs").select("id, finished_at").gte("finished_at", since),
      supabase
        .from("cooked_log")
        .select("title, cooked_at, undone_at")
        .eq("user_id", me)
        .gte("cooked_at", since),
    ]);
    const ids = (logs.data ?? []).map((l) => l.id);
    const sets = ids.length
      ? ((
          await supabase
            .from("workout_sets")
            .select("log_id, done, weight_kg, reps")
            .in("log_id", ids)
        ).data ?? [])
      : [];
    return { logs: logs.data ?? [], sets, cooked: cooked.data ?? [] };
  },
});

const THEME: Record<
  SkinId,
  { bg: string; card: string; ink: string; sub: string; accent: string[]; font: string }
> = {
  widgets: {
    bg: "#0E0E0E",
    card: "#1C1C1E",
    ink: "#FFFFFF",
    sub: "#8E8E93",
    accent: ["#F05A28", "#B9C46A", "#C9B8FF", "#FFB8D7"],
    font: "800 {s}px Inter, system-ui, sans-serif",
  },
  voxel: {
    bg: "#211A42",
    card: "#2C2357",
    ink: "#FFFFFF",
    sub: "#B7AEE0",
    accent: ["#FF6FB5", "#B6F35C", "#5AA9FF", "#FFC94A"],
    font: "700 {s}px 'Pixelify Sans', ui-monospace, monospace",
  },
};

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });

/** Draws the 1080×1350 share card. */
export async function draw(
  canvas: HTMLCanvasElement,
  r: Recap,
  skin: SkinId,
  avatar: Avatar,
  name: string,
) {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const t = THEME[skin];
  const font = (s: number) => t.font.replace("{s}", String(s));
  await document.fonts?.ready;
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);
  // dots / pixels pattern
  ctx.fillStyle = skin === "voxel" ? "#2C2357" : "#1a1a1a";
  for (let x = 20; x < W; x += 36)
    for (let y = 20; y < H; y += 36) {
      const d = skin === "voxel" ? 6 : 3;
      ctx.fillRect(x, y, d, d);
    }

  const range = `${r.from.toLocaleDateString([], { day: "numeric", month: "short" })} – ${r.to.toLocaleDateString([], { day: "numeric", month: "short" })}`;
  ctx.fillStyle = t.sub;
  ctx.font = font(34);
  ctx.fillText(`DAILY · ${range.toUpperCase()}`, 72, 110);
  ctx.fillStyle = t.ink;
  ctx.font = font(96);
  ctx.fillText(`${name}'s week`, 72, 220);

  const tiles: [string, string][] = [
    [String(r.workouts), r.workouts === 1 ? "workout" : "workouts"],
    [r.volume >= 1000 ? `${(r.volume / 1000).toFixed(1)}t` : `${r.volume}kg`, "lifted"],
    [String(r.meals), r.meals === 1 ? "meal cooked" : "meals cooked"],
    [`${r.activeDays}/7`, "active days"],
  ];
  tiles.forEach(([v, l], i) => {
    const x = 72 + (i % 2) * 476;
    const y = 290 + Math.floor(i / 2) * 300;
    ctx.fillStyle = t.accent[i]!;
    ctx.beginPath();
    ctx.roundRect(x, y, 460, 270, skin === "voxel" ? 18 : 48);
    ctx.fill();
    ctx.fillStyle = "#111111";
    ctx.font = font(130);
    ctx.fillText(v, x + 36, y + 160);
    ctx.font = font(38);
    ctx.fillText(l, x + 40, y + 225);
  });

  // the avatar, big, cheering
  try {
    const sheet = await load(sheetUrl(skin, avatar));
    const fw = sheet.width / FRAMES;
    ctx.save();
    if (avatar.filter) ctx.filter = avatar.filter;
    ctx.drawImage(sheet, fw * 7, 0, fw, sheet.height, 590, 900, 400, 400);
    ctx.restore();
  } catch {
    /* no picture: the card works without it */
  }
  if (r.topMeal) {
    try {
      ctx.drawImage(await load(foodArt(r.topMeal, skin)), 72, 960, 200, 200);
    } catch {
      /* ignore */
    }
    ctx.fillStyle = t.sub;
    ctx.font = font(30);
    ctx.fillText("Favourite meal", 290, 1040);
    ctx.fillStyle = t.ink;
    ctx.font = font(44);
    ctx.fillText(r.topMeal.length > 18 ? `${r.topMeal.slice(0, 17)}…` : r.topMeal, 290, 1100);
  }
  ctx.fillStyle = t.sub;
  ctx.font = font(26);
  ctx.fillText("daily — training, kitchen and meals", 72, H - 60);
}

/** Your week as a picture to share or save. */
export function WeeklyRecap({ name }: { name: string }) {
  const skin = useSkin();
  const avatar = useAvatar(skin);
  const { data } = useQuery(recapQuery);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare("share" in navigator), []);
  const recap = data ? weekRecap(data, new Date()) : null;

  useEffect(() => {
    const c = canvas.current;
    if (!c || !recap) return;
    let alive = true;
    void draw(c, recap, skin, avatar, name).then(() => alive && setUrl(c.toDataURL("image/png")));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, skin, avatar.id, name]);

  async function share() {
    const c = canvas.current;
    if (!c) return;
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
    if (!blob) return;
    const file = new File([blob], "daily-week.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "My week on Daily" }).catch(() => undefined);
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "daily-week.png";
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Saved the picture");
  }

  return (
    <section
      data-pet-perch
      className="space-y-3 rounded-3xl bg-card p-4 text-card-foreground"
      aria-label="Your week"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg">Your week</h2>
          <p className="text-sm text-muted-foreground">
            {recap ? `${recap.workouts} workouts · ${recap.meals} meals cooked` : "Loading…"}
          </p>
        </div>
        <Button className="h-11 rounded-full" onClick={() => void share()} disabled={!url}>
          {canShare ? (
            <Share2 className="mr-1.5 h-4 w-4" />
          ) : (
            <Download className="mr-1.5 h-4 w-4" />
          )}{" "}
          Share
        </Button>
      </div>
      <canvas ref={canvas} className="hidden" />
      {url && (
        <img
          src={url}
          alt="Your week as a picture"
          className="mx-auto w-full max-w-xs rounded-2xl shadow-pop"
        />
      )}
    </section>
  );
}
