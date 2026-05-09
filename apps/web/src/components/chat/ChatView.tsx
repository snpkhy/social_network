"use client";

import { useCallback, useEffect } from "react";
import ChatHeader from "@/components/chat/ChatHeader";
import MessageList from "@/components/chat/MessageList";
import MessageInput from "@/components/chat/MessageInput";
import { useChatMessages } from "@/hooks/useChatMessages";
import { useCall } from "@/components/call/CallProvider";
import type { Chat, ChatMember } from "@/types/chat";

interface ChatViewProps {
  chat: Chat;
  currentUserId: string | undefined;
  onClose: () => void;
}

export default function ChatView({
  chat,
  currentUserId,
  onClose,
}: ChatViewProps) {
  const { messages, loading, sendMessage, sendVoiceMessage, sendError, sending } =
    useChatMessages(chat, currentUserId);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  const otherMember: ChatMember | undefined =
    chat.members?.find((m) => m.userId !== currentUserId) || chat.members?.[0];
  const displayName = otherMember?.user?.username ?? "Чат";

  const { startAudioCall, status: callStatus } = useCall();
  const handleStartAudioCall = useCallback(() => {
    if (!otherMember || otherMember.userId === currentUserId) return;
    startAudioCall(
      {
        userId: otherMember.userId,
        username: otherMember.user?.username ?? "Виклик",
        avatarUrl: otherMember.user?.avatarUrl ?? null,
      },
      chat.id,
    );
  }, [chat.id, currentUserId, otherMember, startAudioCall]);

  const canCall =
    !!otherMember &&
    otherMember.userId !== currentUserId &&
    chat.type !== "GROUP";

  return (
    <div className="flex-1 h-full min-h-0 w-full min-w-0 backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300 [isolation:isolate]">
      <ChatHeader
        displayName={displayName}
        otherMember={otherMember}
        onClose={onClose}
        {...(canCall ? { onStartAudioCall: handleStartAudioCall } : {})}
        callDisabled={callStatus !== "idle"}
      />

      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        loading={loading}
        isGroup={chat.type === "GROUP"}
      />

      <MessageInput onSend={sendMessage} onSendVoice={sendVoiceMessage} disabled={sending} />

      {sendError && (
        <div className="px-4 md:px-6 pb-4">
          <p className="text-sm text-rose-600">{sendError}</p>
        </div>
      )}
    </div>
  );
}
