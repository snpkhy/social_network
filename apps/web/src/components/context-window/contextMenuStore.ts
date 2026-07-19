import { useSyncExternalStore } from "react";
import type { Message } from "@/types/chat";

/**
 * Simple reactive store to hold the currently right-clicked message.
 * Supports subscriptions so components (like ContextWindowForChats) re-render
 * immediately when a message is right-clicked.
 */
let currentMessage: Message | null = null;
let currentIsSent = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function setContextMessage(message: Message, isSent: boolean) {
  currentMessage = message;
  currentIsSent = isSent;
  notify();
}

export function getContextMessage(): Message | null {
  return currentMessage;
}

export function getContextIsSent(): boolean {
  return currentIsSent;
}

export function clearContextMessage() {
  currentMessage = null;
  currentIsSent = false;
  notify();
}

export function subscribeContextStore(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useContextStore() {
  return useSyncExternalStore(
    subscribeContextStore,
    () => ({ message: currentMessage, isSent: currentIsSent }),
    () => ({ message: null, isSent: false }),
  );
}
