import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, Copy, LogOut, RefreshCw, Share2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { profileQuery } from "@/features/gym/data";
import { findAvatar } from "@/features/pet/avatars";
import { Sprite } from "@/features/pet/Sprite";
import type { SkinId } from "@/lib/skins";
import { friendsQuery, householdQuery, social, useInvalidateSocial, type FriendCard } from "./data";
import { levelShare, nicknameError } from "./progress";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

/** Your nickname: shown as your name in the app, and how friends find you. */
export function NameSection() {
  const qc = useQueryClient();
  const profile = useQuery(profileQuery).data;
  const [nick, setNick] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setNick(profile?.nickname ?? ""), [profile?.nickname]);
  const error = nick ? nicknameError(nick) : null;
  const changed = nick.trim().replace(/^@/, "") !== (profile?.nickname ?? "");

  async function save() {
    const bad = nicknameError(nick);
    if (bad) {
      toast.error(bad);
      return;
    }
    setBusy(true);
    try {
      await social.setNickname(nick);
      await qc.invalidateQueries({ queryKey: ["gym", "profile"] });
      toast.success("Name saved");
    } catch (e) {
      toast.error(msg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2 tile p-4" aria-label="Your name">
      <h2 className="text-lg">Your name</h2>
      <p className="-mt-1 text-xs text-muted-foreground">
        Shown across the app. Friends find you with it.
      </p>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            @
          </span>
          <Input
            className="h-11 pl-7"
            value={nick}
            maxLength={21}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="nickname"
            aria-invalid={!!error}
            onChange={(e) => setNick(e.target.value.replace(/\s/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </div>
        <Button className="h-11 px-5" disabled={busy || !changed || !!error} onClick={save}>
          Save
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </section>
  );
}

/** One kitchen for the household: pantry, shopping list, meal plan and recipes. AI settings stay yours. */
export function SharedKitchen() {
  const { data: h, isLoading } = useQuery(householdQuery);
  const refresh = useInvalidateSocial();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  useEffect(() => setName(h?.name ?? ""), [h?.name]);

  if (isLoading) return null;
  if (!h) return null; // migration 0022 not run yet

  const solo = h.members.length <= 1;
  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
      toast.success(ok);
    } catch (e) {
      toast.error(msg(e));
    } finally {
      setBusy(false);
    }
  };

  async function share() {
    const text = `Join my kitchen on Daily with code ${h!.invite_code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(h!.invite_code);
        toast.success("Code copied");
      }
    } catch {
      /* closed the share sheet */
    }
  }

  return (
    <section className="space-y-4 tile p-4" aria-label="Shared kitchen">
      <div>
        <h2 className="text-lg">Shared kitchen</h2>
        <p className="text-xs text-muted-foreground">
          Pantry, shopping list, meal plan and recipes are shared with everyone here. Workouts, food
          log totals and AI stay yours.
        </p>
      </div>

      <div className="flex gap-2">
        <Input
          className="h-11 min-w-0 flex-1"
          value={name}
          maxLength={40}
          aria-label="Kitchen name"
          onChange={(e) => setName(e.target.value)}
        />
        {name.trim() && name.trim() !== h.name && (
          <Button
            className="h-11"
            disabled={busy}
            onClick={() => run(() => social.rename(name.trim()), "Renamed")}
          >
            <Check className="h-4 w-4" />
          </Button>
        )}
      </div>

      <ul className="flex flex-wrap gap-2" aria-label="Members">
        {h.members.map((m) => (
          <li
            key={m.user_id}
            className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-background/40 px-3 text-sm"
          >
            {m.me ? "You" : m.nickname ? `@${m.nickname}` : "Member"}
            {m.role === "owner" && <span className="text-[10px] uppercase opacity-60">owner</span>}
          </li>
        ))}
      </ul>

      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">Invite code: give it to who you live with</p>
        <div className="flex items-center gap-2">
          <code className="flex h-11 flex-1 items-center justify-center rounded-xl border border-dashed border-border font-mono text-xl tracking-[0.25em]">
            {h.invite_code}
          </code>
          <Button
            size="icon"
            variant="outline"
            className="h-11 w-11"
            aria-label="Share code"
            onClick={share}
          >
            {typeof navigator !== "undefined" && "share" in navigator ? (
              <Share2 className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-11 w-11"
            aria-label="New code"
            disabled={busy}
            onClick={() => run(social.newCode, "New code made; the old one stops working")}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {solo ? (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">
            Got a code? Your pantry, recipes and plans move into that kitchen.
          </p>
          <div className="flex gap-2">
            <Input
              className="h-11 min-w-0 flex-1 font-mono uppercase tracking-widest"
              value={code}
              maxLength={8}
              placeholder="CODE"
              autoCapitalize="characters"
              aria-label="Invite code to join"
              onChange={(e) => setCode(e.target.value.replace(/\s/g, ""))}
            />
            <Button
              className="h-11 px-5"
              disabled={busy || code.length < 6}
              onClick={() =>
                run(async () => {
                  await social.join(code);
                  setCode("");
                }, "You joined the kitchen")
              }
            >
              Join
            </Button>
          </div>
        </div>
      ) : confirmLeave ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/50 p-3 text-sm">
          <span className="flex-1">Leave? You start again with an empty kitchen.</span>
          <Button variant="ghost" className="h-10" onClick={() => setConfirmLeave(false)}>
            Stay
          </Button>
          <Button
            variant="destructive"
            className="h-10"
            disabled={busy}
            onClick={() =>
              run(social.leave, "You left the kitchen").then(() => setConfirmLeave(false))
            }
          >
            Leave
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="h-11 w-full" onClick={() => setConfirmLeave(true)}>
          <LogOut className="mr-1 h-4 w-4" /> Leave this kitchen
        </Button>
      )}
    </section>
  );
}

function FriendRow({
  f,
  skin,
  busy,
  act,
}: {
  f: FriendCard;
  skin: SkinId;
  busy: boolean;
  act: (fn: () => Promise<void>, ok: string) => void;
}) {
  const avatar = findAvatar(skin, skin === "voxel" ? f.avatar_voxel : f.avatar_widgets);
  const p = f.progress;
  return (
    <li className="flex items-center gap-3 py-2">
      <Sprite avatar={avatar} skin={skin} className="h-12 w-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">@{f.nickname ?? "someone"}</div>
        {f.status === "accepted" && p ? (
          <>
            <div className="text-xs text-muted-foreground">
              Level {p.level} · {p.streak} day streak · {p.workouts} workouts
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${levelShare(p) * 100}%` }} />
            </div>
          </>
        ) : (
          <div className="text-xs text-muted-foreground">
            {f.incoming ? "Wants to be friends" : "Request sent"}
          </div>
        )}
      </div>
      {f.status === "pending" && f.incoming && (
        <Button
          size="icon"
          className="h-10 w-10"
          aria-label={`Accept @${f.nickname}`}
          disabled={busy}
          onClick={() => act(() => social.accept(f.id), "Friends now")}
        >
          <Check className="h-4 w-4" />
        </Button>
      )}
      <Button
        size="icon"
        variant="ghost"
        className="h-10 w-10"
        aria-label={f.status === "accepted" ? `Remove @${f.nickname}` : `Cancel @${f.nickname}`}
        disabled={busy}
        onClick={() =>
          act(() => social.remove(f.id), f.status === "accepted" ? "Removed" : "Cancelled")
        }
      >
        <X className="h-4 w-4" />
      </Button>
    </li>
  );
}

/** Friends see only your nickname, avatar, level and streak, never your workouts or food. */
export function FriendsSection({ skin }: { skin: Exclude<SkinId, "classic"> }) {
  const qc = useQueryClient();
  const { data: friends, isLoading } = useQuery(friendsQuery);
  const hasNick = !!useQuery(profileQuery).data?.nickname;
  const [nick, setNick] = useState("");
  const [busy, setBusy] = useState(false);
  if (isLoading || friends === null || friends === undefined) return null;

  const act = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ["social", "friends"] });
      toast.success(ok);
    } catch (e) {
      toast.error(msg(e));
    } finally {
      setBusy(false);
    }
  };
  const incoming = friends.filter((f) => f.status === "pending" && f.incoming);
  const rest = friends
    .filter((f) => !(f.status === "pending" && f.incoming))
    .sort((a, b) => (b.progress?.xp ?? -1) - (a.progress?.xp ?? -1));

  return (
    <section className="space-y-3 tile p-4" aria-label="Friends">
      <h2 className="text-lg">Friends</h2>
      {!hasNick ? (
        <p className="text-sm text-muted-foreground">
          Pick a nickname above so friends can find you.
        </p>
      ) : (
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              @
            </span>
            <Input
              className="h-11 pl-7"
              value={nick}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="their nickname"
              aria-label="Friend's nickname"
              onChange={(e) => setNick(e.target.value.replace(/\s/g, ""))}
            />
          </div>
          <Button
            className="h-11 px-4"
            disabled={busy || nick.replace(/^@/, "").length < 3}
            onClick={() =>
              act(async () => {
                await social.request(nick);
                setNick("");
              }, "Request sent")
            }
          >
            <UserPlus className="mr-1 h-4 w-4" /> Add
          </Button>
        </div>
      )}
      {friends.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Friends see your level and streak only, never your workouts or meals.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {[...incoming, ...rest].map((f) => (
            <FriendRow key={f.id} f={f} skin={skin} busy={busy} act={act} />
          ))}
        </ul>
      )}
    </section>
  );
}
