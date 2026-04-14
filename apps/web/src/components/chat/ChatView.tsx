"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import ChatHeader from "@/components/chat/ChatHeader";
import MessageList from "@/components/chat/MessageList";
import MessageInput from "@/components/chat/MessageInput";
import { useChatMessages } from "@/hooks/useChatMessages";
import type { Chat, ChatMember, Message } from "@/types/chat";
import ContextWindowForChats from "@/components/context-window/ContextWindowForChats";
import type { ContextMenuActions } from "@/components/context-window/ContextWindowForChats";
import { Toast } from "@/components/modal/toast_window";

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

  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showCopyToast, setShowCopyToast] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (replyTo) {
          setReplyTo(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose, replyTo]);

  const otherMember: ChatMember | undefined =
    chat.members?.find((m) => m.userId !== currentUserId) || chat.members?.[0];
  const displayName = otherMember?.user?.username ?? "Чат";

  const handleReply = useCallback((message: Message) => {
    setReplyTo(message);
  }, []);

  const handleCopy = useCallback(async (message: Message) => {
    const text = message.text ?? "";
    if (text) {
      try {
        await navigator.clipboard.writeText(text);
        setShowCopyToast(true);
      } catch (err) {
        console.error("Failed to copy text:", err);
      }
    }
  }, []);

  // Stub callbacks for future backend integration
  const handleTranslate = useCallback(() => {
    // TODO: integrate with translation API
  }, []);

  const handlePin = useCallback(() => {
    // TODO: integrate with pin API
  }, []);

  const handleForward = useCallback(() => {
    // TODO: integrate with forward API
  }, []);

  const handleSelect = useCallback(() => {
    // TODO: implement multi-select mode
  }, []);

  const handleDelete = useCallback(() => {
    // TODO: integrate with delete API
  }, []);

  const handleReaction = useCallback(() => {
    // TODO: integrate with reaction API
  }, []);

  const contextMenuActions: ContextMenuActions = {
    onReply: handleReply,
    onCopy: handleCopy,
    onTranslate: handleTranslate,
    onPin: handlePin,
    onForward: handleForward,
    onSelect: handleSelect,
    onDelete: handleDelete,
    onReaction: handleReaction,
  };

  const handleSendMessage = useCallback(
    (text: string) => {
      sendMessage(text);
      setReplyTo(null);
    },
    [sendMessage],
  );

  return (
    <>
      <div className="flex-1 h-full min-h-0 w-full min-w-0 backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300 [isolation:isolate]">
        <ChatHeader
          displayName={displayName}
          otherMember={otherMember}
          onClose={onClose}
        />

        <MessageList
          messages={messages}
          currentUserId={currentUserId}
          loading={loading}
          isGroup={chat.type === "GROUP"}
        />

        {/* Reply preview bar */}
        {replyTo && (
          <div className="px-4 md:px-6 py-2 border-t border-white/20 bg-violet-50/60 backdrop-blur-xl flex items-center gap-3">
            <div className="w-1 h-8 rounded-full bg-violet-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-violet-600 truncate">
                {replyTo.sender?.username ?? "Повідомлення"}
              </p>
              <p className="text-sm text-slate-600 truncate">
                {replyTo.text ?? (replyTo.voiceUrl ? "🎤 Голосове повідомлення" : "Повідомлення")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="p-1 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <MessageInput onSend={handleSendMessage} onSendVoice={sendVoiceMessage} disabled={sending} />

        {sendError && (
          <div className="px-4 md:px-6 pb-4">
            <p className="text-sm text-rose-600">{sendError}</p>
          </div>
        )}
      </div>

      {/* Rendered outside overflow-hidden so position:fixed works correctly */}
      <ContextWindowForChats {...contextMenuActions} />

      <Toast 
        type="success" 
        gradientFrom="#a78bfa" 
        gradientTo="#8b5cf6" 
        isVisible={showCopyToast} 
        onClose={() => setShowCopyToast(false)}
      >
        <Toast.Icon />
        <Toast.Content>
          <Toast.Title>Текст скопійовано</Toast.Title>
          <Toast.Message>Текст повідомлення додано до буферу обміну</Toast.Message>
        </Toast.Content>
        <Toast.CloseButton />
      </Toast>
    </>
  );
}

