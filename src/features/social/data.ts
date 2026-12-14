import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { readProgress, type Progress } from "./progress";

/** Shared kitchen (household) and friends: all through database functions from migration 0022. */
export type Member = {
  user_id: string;
  role: "owner" | "member";
  me: boolean;
  nickname: string | null;
  avatar_widgets: string | null;
  avatar_voxel: string | null;
};
export type Household = { id: string; name: string; invite_code: string; members: Member[] };

export type FriendCard = {
  id: string;
  user_id: string;
  nickname: string | null;
  avatar_widgets: string | null;
  avatar_voxel: string | null;
  status: "pending" | "accepted";
  incoming: boolean;
  progress: Progress | null;
};

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Your household; null before migration 0022 is run. */
export const householdQuery = queryOptions({
  queryKey: ["social", "household"],
  queryFn: async (): Promise<Household | null> => {
    const { data, error } = await supabase.rpc("household_info");
    if (error || !data) return null;
    const h = data as unknown as Household;
    return { ...h, members: Array.isArray(h.members) ? h.members : [] };
  },
});

export const friendsQuery = queryOptions({
  queryKey: ["social", "friends"],
  queryFn: async (): Promise<FriendCard[] | null> => {
    const { data, error } = await supabase.rpc("friend_cards");
    if (error) return null;
    return ((data as unknown as FriendCard[]) ?? []).map((f) => ({
      ...f,
      progress: readProgress(f.progress),
    }));
  },
});

export const social = {
  async join(code: string) {
    fail((await supabase.rpc("join_household", { p_code: code.trim() })).error);
  },
  async leave() {
    fail((await supabase.rpc("leave_household")).error);
  },
  async newCode() {
    fail((await supabase.rpc("new_invite_code")).error);
  },
  async rename(name: string) {
    fail((await supabase.rpc("rename_household", { p_name: name })).error);
  },
  /** "pending" or "friends" (when they had already asked you). */
  async request(nickname: string): Promise<string> {
    const { data, error } = await supabase.rpc("request_friend", { p_nickname: nickname });
    fail(error);
    return String(data);
  },
  async accept(id: string) {
    fail((await supabase.rpc("accept_friend", { p_id: id })).error);
  },
  async remove(id: string) {
    fail((await supabase.from("friendships").delete().eq("id", id)).error);
  },
  /** Saves your nickname; a taken one gives a clear message. */
  async setNickname(nickname: string) {
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error("Not signed in");
    const { error } = await supabase
      .from("profiles")
      .update({ nickname: nickname.trim().replace(/^@/, "") })
      .eq("id", id);
    if (error?.code === "23505") throw new Error("That nickname is taken");
    if (error?.code === "23514") throw new Error("Only letters, numbers, _ and . (3-20)");
    fail(error);
  },
};

/** After joining or leaving, every kitchen screen must reload. */
export function useInvalidateSocial() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["social"] }),
      qc.invalidateQueries({ queryKey: ["pantry"] }),
      qc.invalidateQueries({ queryKey: ["cook"] }),
      qc.invalidateQueries({ queryKey: ["kitchen"] }),
      qc.invalidateQueries({ queryKey: ["gym", "profile"] }),
    ]);
}
