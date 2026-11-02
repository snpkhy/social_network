import { useSyncExternalStore } from "react";
import type { Message } from "@repo/client-core";

export interface ContextMenuState {
  message: Message | null;
  isSent: boolean;
}

const SERVER_SNAPSHOT: ContextMenuState = { message: null, isSent: false };
let snapshot: ContextMenuState = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function setContextMessage(message: Message, isSent: boolean) {
  snapshot = { message, isSent };
  notify();
}

export function getContextMessage(): Message | null {
  return snapshot.message;
}

export function getContextIsSent(): boolean {
  return snapshot.isSent;
}

export function clearContextMessage() {
  snapshot = SERVER_SNAPSHOT;
  notify();
}

export function getContextSnapshot(): ContextMenuState {
  return snapshot;
}

export function subscribeContextStore(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useContextStore(): ContextMenuState {
  return useSyncExternalStore(
    subscribeContextStore,
    getContextSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
