import { useSyncExternalStore } from "react";
import type { AiRecipe } from "./ai-recipes";

export type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  cards?: AiRecipe[];
  error?: boolean;
  streaming?: boolean;
};

type State = { messages: Message[]; busy: boolean };

/**
 * The cooking chat lives here, not inside the screen, so it is still there after the person visits
 * another tab and comes back, and an answer that is still arriving is not lost. It is cleared on
 * sign-out and when the page is reloaded (it is kept in memory only).
 */
let state: State = { messages: [], busy: false };
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const takeId = () => nextId++;

export function setMessages(update: (all: Message[]) => Message[]) {
  state = { ...state, messages: update(state.messages) };
  emit();
}

export function setBusy(busy: boolean) {
  if (state.busy === busy) return;
  state = { ...state, busy };
  emit();
}

/** Forget the conversation (sign-out, and between tests). */
export function resetChatSession() {
  state = { messages: [], busy: false };
  nextId = 1;
  emit();
}

export const useChatSession = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
