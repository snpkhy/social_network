"use client";

import { useSelector } from "react-redux";
import { RootState } from "@/store/store";
import type { Chat, Message } from "@/types/chat";
import { useMessageHistory } from "./useMessageHistory";
import { useMessageSubscriptions } from "./useMessageSubscriptions";
import { useMessageMutations } from "./useMessageMutations";

export function useChatMessages(
  chat: Chat | undefined,
  currentUserId: string | undefined,
) {
  const chatId = chat?.id;

  const storedMessages: Message[] = useSelector(
    (state: RootState) => state.chats.messagesByChatId[chatId ?? ""] || [],
  );
  const isLoading = useSelector(
    (state: RootState) => state.chats.loadingStates[chatId ?? ""],
  );
  const isFirstTimeLoading = isLoading === undefined;
  const loading = isFirstTimeLoading || isLoading;

  const history = useMessageHistory(chat, currentUserId);
  useMessageSubscriptions(chat, currentUserId);
  const mutations = useMessageMutations(chat, currentUserId, storedMessages);

  // Нове повідомлення має стати в кінець чату, а не в кінець вікна навколо
  // старого повідомлення: спершу повертаємося до найновішої сторінки.
  const { jumpToLatest } = history;
  const leavingWindow =
    <Args extends unknown[], Result>(send: (...args: Args) => Result) =>
    (...args: Args) => {
      jumpToLatest();
      return send(...args);
    };

  return {
    messages: storedMessages,
    loading,
    ...history,
    ...mutations,
    sendMessage: leavingWindow(mutations.sendMessage),
    sendVoiceMessage: leavingWindow(mutations.sendVoiceMessage),
    sendVideoMessage: leavingWindow(mutations.sendVideoMessage),
    sendMediaFile: leavingWindow(mutations.sendMediaFile),
  };
}
