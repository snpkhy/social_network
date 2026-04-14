import type { Message } from "@/types/chat";

/**
 * Simple store to hold the currently right-clicked message.
 * This is needed because react-contexify passes props only to Item handlers,
 * but QuickReactions needs the message context for emoji reactions
 * before any Item click fires.
 */
let currentMessage: Message | null = null;
let currentIsSent = false;

export function setContextMessage(message: Message, isSent: boolean) {
  currentMessage = message;
  currentIsSent = isSent;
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
}
