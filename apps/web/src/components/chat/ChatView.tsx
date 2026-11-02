"use client";

import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X } from "lucide-react";
import ChatHeader from "@/components/chat/ChatHeader";
import MessageList from "@/components/chat/MessageList";
import MessageInput from "@/components/chat/MessageInput";
import SelectionToolbar from "@/components/chat/SelectionToolbar";
import PhotoViewerModal from "@/components/chat/PhotoViewerModal";
import PinnedMessageBar from "@/components/chat/PinnedMessageBar";
import PinConfirmModal from "@/components/chat/PinConfirmModal";
import { useChatMessages } from "@/hooks/useChatMessages";
import { usePinnedMessages } from "@/hooks/usePinnedMessages";
import { useCall } from "@/components/call/CallProvider";
import type { Chat, ChatMember, Message, PinnedMessage } from "@/types/chat";
import { setReplyToMessage, clearReplyToMessage } from "@/store/chatsSlice";
import ContextWindowForChats from "@/components/context-window/ContextWindowForChats";
import type { ContextMenuActions } from "@/components/context-window/ContextWindowForChats";
import CopyToast from "@/components/modal/CopyToast";
import {
  enterSelectMode,
  toggleSelected,
  clearSelection,
} from "@/store/selectionSlice";
import { getReplyPreviewText } from "@/lib/messageUtils";
import { resolveUploadUrl } from "@/lib/uploads";
import type { RootState } from "@/store/store";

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
  const maxReactionsPerMessage = 3;
  const dispatch = useDispatch();
  const isDirectChat = chat.type === "DIRECT";

  const { isSelecting, selectedIds } = useSelector(
    (state: RootState) => state.selection,
  );

  const {
    messages,
    loading,
    hasOlderMessages,
    loadingOlderMessages,
    loadOlderMessages,
    hasNewerMessages,
    loadingNewerMessages,
    loadNewerMessages,
    jumpToMessage,
    jumpToLatest,
    sendMessage,
    sendVoiceMessage,
    sendMediaFile,
    sendVideoMessage,
    toggleReaction,
    deleteMessage,
    deleteMessageForEveryone,
    editMessage,
    sendError,
    sending,
  } = useChatMessages(chat, currentUserId);

  const {
    pinnedMessages,
    activeIndex,
    pinMessage,
    unpinMessage,
    cycleNext,
    setIndex,
  } = usePinnedMessages(chat, currentUserId);

  const replyTo = useSelector(
    (state: RootState) => state.chats.replyToByChatId[chat.id] || null,
  );
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [showCopyToast, setShowCopyToast] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);

  // Pinning modal state & scroll highlight state
  const [pinModalMessage, setPinModalMessage] = useState<Message | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Merge decrypted message content from messages array into pinnedMessages
  const resolvedPinnedMessages = useMemo(() => {
    const messageById = new Map(messages.map((m) => [m.id, m]));
    return pinnedMessages.map((pin) => {
      const decrypted = messageById.get(pin.messageId);
      if (decrypted) {
        return {
          ...pin,
          message: decrypted,
        };
      }
      return pin;
    });
  }, [pinnedMessages, messages]);

  // Memoize list of all image messages for navigation in the modal viewer
  const viewerImages = useMemo(() => {
    return messages
      .filter((msg) => msg.mediaUrl && !msg.deletedAt && !!msg.mediaUrl.match(/\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i))
      .map((msg) => ({
        messageId: msg.id,
        url: resolveUploadUrl(msg.mediaUrl!),
        senderName: msg.senderId === currentUserId ? "Ви" : (msg.sender?.username ?? "Користувач"),
        createdAt: msg.createdAt,
        caption: msg.text ?? null,
      }));
  }, [messages, currentUserId]);

  const handleImageClick = useCallback((messageId: string) => {
    const index = viewerImages.findIndex((img) => img.messageId === messageId);
    if (index !== -1) {
      setActivePhotoIndex(index);
    }
  }, [viewerImages]);

  // Clear selection & reset state when chat changes
  useEffect(() => {
    dispatch(clearSelection());
    dispatch(clearReplyToMessage({ chatId: chat.id }));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEditingMessage(null);
    setPinModalMessage(null);
    setHighlightedMessageId(null);
  }, [chat.id, dispatch]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (pinModalMessage) {
          setPinModalMessage(null);
        } else if (isSelecting) {
          dispatch(clearSelection());
        } else if (editingMessage) {
          setEditingMessage(null);
        } else if (replyTo) {
          dispatch(clearReplyToMessage({ chatId: chat.id }));
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose, replyTo, editingMessage, isSelecting, pinModalMessage, dispatch, chat.id]);

  const otherMember: ChatMember | undefined =
    chat.members?.find((m) => m.userId !== currentUserId) || chat.members?.[0];
  const displayName = otherMember?.user?.username ?? "Чат";
  const { startAudioCall, startVideoCall, status: callStatus } = useCall();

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

  const handleStartVideoCall = useCallback(() => {
    if (!otherMember || otherMember.userId === currentUserId) return;
    startVideoCall(
      {
        userId: otherMember.userId,
        username: otherMember.user?.username ?? "Виклик",
        avatarUrl: otherMember.user?.avatarUrl ?? null,
      },
      chat.id,
    );
  }, [chat.id, currentUserId, otherMember, startVideoCall]);
  const canCall =
    !!otherMember &&
    otherMember.userId !== currentUserId &&
    chat.type !== "GROUP";

  const handleReply = useCallback((message: Message) => {
    dispatch(setReplyToMessage({ chatId: chat.id, message }));
    setEditingMessage(null);
  }, [chat.id, dispatch]);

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

  const handleTranslate = useCallback(() => {
    // TODO: integrate with translation API
  }, []);

  // Open confirmation modal when "Pin" is clicked
  const handlePin = useCallback((message: Message) => {
    setPinModalMessage(message);
  }, []);

  const handleUnpinFromMenu = useCallback((message: Message) => {
    void unpinMessage(message.id);
  }, [unpinMessage]);

  const handleConfirmPin = useCallback(
    (keepPrevious: boolean, forEveryone: boolean) => {
      if (!pinModalMessage) return;
      void pinMessage(pinModalMessage.id, keepPrevious, forEveryone);
      setPinModalMessage(null);
    },
    [pinModalMessage, pinMessage],
  );

  const isPinnedMessage = useCallback(
    (messageId: string) => {
      return pinnedMessages.some((p) => p.messageId === messageId);
    },
    [pinnedMessages],
  );

  const highlightMessage = useCallback((messageId: string) => {
    setHighlightedMessageId(messageId);
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedMessageId(null);
    }, 2000);
  }, []);

  // Ціль може бути поза завантаженими сторінками: спершу вікно навколо неї,
  // потім підсвітка (MessageList скролить до підсвіченого повідомлення).
  const handleScrollToMessage = useCallback(
    (messageId: string) => {
      void jumpToMessage(messageId, () => highlightMessage(messageId));
    },
    [jumpToMessage, highlightMessage],
  );

  const handleSelectPinned = useCallback(
    (pinned: PinnedMessage, targetIndex?: number) => {
      if (typeof targetIndex === "number") {
        setIndex(targetIndex);
      } else {
        cycleNext();
      }
      handleScrollToMessage(pinned.messageId);
    },
    [cycleNext, setIndex, handleScrollToMessage],
  );

  const handleForward = useCallback(() => {
    // TODO: integrate with forward API
  }, []);

  const handleSelect = useCallback(
    (message: Message) => {
      dispatch(enterSelectMode(message.id));
    },
    [dispatch],
  );

  const handleToggleSelect = useCallback(
    (messageId: string) => {
      dispatch(toggleSelected(messageId));
    },
    [dispatch],
  );

  const handleCancelSelection = useCallback(() => {
    dispatch(clearSelection());
  }, [dispatch]);

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return;
    const selectedMessages = messages.filter((m) => selectedIds.includes(m.id));
    await Promise.all(
      selectedMessages.map((m) => {
        const isMine = m.senderId === currentUserId;
        if (isMine) {
          return deleteMessage(m.id);
        } else if (isDirectChat) {
          return deleteMessageForEveryone(m.id);
        }
        return Promise.resolve();
      }),
    );
    dispatch(clearSelection());
  }, [
    selectedIds,
    messages,
    currentUserId,
    isDirectChat,
    deleteMessage,
    deleteMessageForEveryone,
    dispatch,
  ]);

  const handleDelete = useCallback(
    (message: Message) => {
      void deleteMessage(message.id);
    },
    [deleteMessage],
  );

  const handleDeleteForEveryone = useCallback(
    (message: Message) => {
      void deleteMessageForEveryone(message.id);
    },
    [deleteMessageForEveryone],
  );

  const handleEdit = useCallback(
    (message: Message) => {
      if (message.deletedAt) return;
      setEditingMessage(message);
      dispatch(clearReplyToMessage({ chatId: chat.id }));
    },
    [chat.id, dispatch],
  );

  const handleReaction = useCallback(
    (emoji: string, message: Message) => {
      const myReactionCount =
        message.reactions?.filter(
          (reaction) => reaction.userId === currentUserId,
        ).length ?? 0;
      const alreadyReactedWithEmoji =
        message.reactions?.some(
          (reaction) =>
            reaction.userId === currentUserId && reaction.emoji === emoji,
        ) ?? false;

      if (!alreadyReactedWithEmoji && myReactionCount >= maxReactionsPerMessage) {
        return;
      }

      void toggleReaction(message.id, emoji);
    },
    [currentUserId, maxReactionsPerMessage, toggleReaction],
  );

  const handleReactionByMessageId = useCallback(
    (messageId: string, emoji: string) => {
      void toggleReaction(messageId, emoji);
    },
    [toggleReaction],
  );

  const contextMenuActions: ContextMenuActions = {
    onReply: handleReply,
    onEdit: handleEdit,
    onCopy: handleCopy,
    onTranslate: handleTranslate,
    onPin: handlePin,
    onUnpin: handleUnpinFromMenu,
    isPinnedMessage,
    onForward: handleForward,
    onSelect: handleSelect,
    onDelete: handleDelete,
    onDeleteForEveryone: handleDeleteForEveryone,
    onReaction: handleReaction,
    isDirectChat,
  };

  const handleSendOrEdit = useCallback(
    (text: string) => {
      if (editingMessage) {
        void editMessage(editingMessage.id, text);
        setEditingMessage(null);
      } else {
        sendMessage(text, { replyToMessageId: replyTo?.id });
        dispatch(clearReplyToMessage({ chatId: chat.id }));
      }
    },
    [editingMessage, editMessage, sendMessage, replyTo, chat.id, dispatch],
  );

  return (
    <>
      <div className="flex-1 h-full min-h-0 w-full min-w-0 backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300 [isolation:isolate]">
        <ChatHeader
          displayName={displayName}
          otherMember={otherMember}
          onClose={onClose}
          {...(canCall
            ? {
                onStartAudioCall: handleStartAudioCall,
                onStartVideoCall: handleStartVideoCall,
              }
            : {})}
          callDisabled={callStatus !== "idle"}
        />

        {/* Pinned Message Bar below Header */}
        <PinnedMessageBar
          pinnedMessages={resolvedPinnedMessages}
          activeIndex={activeIndex}
          onSelectPinned={handleSelectPinned}
          onUnpin={unpinMessage}
        />

        <MessageList
          chatId={chat.id}
          messages={messages}
          currentUserId={currentUserId}
          loading={loading}
          onToggleReaction={handleReactionByMessageId}
          isGroup={chat.type === "GROUP"}
          isSelecting={isSelecting}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onImageClick={handleImageClick}
          highlightedMessageId={highlightedMessageId}
          onReply={handleReply}
          onScrollToMessage={handleScrollToMessage}
          hasOlderMessages={hasOlderMessages}
          loadingOlderMessages={loadingOlderMessages}
          onLoadOlderMessages={loadOlderMessages}
          hasNewerMessages={hasNewerMessages}
          loadingNewerMessages={loadingNewerMessages}
          onLoadNewerMessages={loadNewerMessages}
          onJumpToLatest={jumpToLatest}
        />

        {replyTo && !isSelecting && !editingMessage && (
          <div className="px-4 md:px-6 py-2 border-t border-white/20 bg-violet-50/60 backdrop-blur-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-1 duration-200">
            <div className="w-1 h-8 rounded-full bg-violet-500 shrink-0" />
            <button
              type="button"
              onClick={() => handleScrollToMessage(replyTo.id)}
              className="flex-1 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer"
            >
              <p className="text-xs font-semibold text-violet-600 truncate">
                {replyTo.sender?.username ?? "Повідомлення"}
              </p>
              <p className="text-sm text-slate-600 truncate">
                {getReplyPreviewText(replyTo)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => dispatch(clearReplyToMessage({ chatId: chat.id }))}
              className="p-1 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
              aria-label="Скасувати відповідь"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {isSelecting ? (
          <SelectionToolbar
            selectedCount={selectedIds.length}
            onCancel={handleCancelSelection}
            onDelete={handleBulkDelete}
          />
        ) : (
          <MessageInput
            onSend={handleSendOrEdit}
            onSendVoice={sendVoiceMessage}
            onSendVideo={sendVideoMessage}
            onSendMedia={(file, caption) => sendMediaFile(file, caption, replyTo?.id)}
            editingMessage={editingMessage}
            replyToMessage={replyTo}
            onCancelEdit={() => setEditingMessage(null)}
            disabled={sending}
          />
        )}

        {sendError && (
          <div className="px-4 md:px-6 pb-4">
            <p className="text-sm text-rose-600">{sendError}</p>
          </div>
        )}
      </div>

      <ContextWindowForChats {...contextMenuActions} />

      <CopyToast
        isVisible={showCopyToast}
        onClose={() => setShowCopyToast(false)}
      />

      {activePhotoIndex !== null && (
        <PhotoViewerModal
          images={viewerImages}
          activeIndex={activePhotoIndex}
          onClose={() => setActivePhotoIndex(null)}
          onNavigate={(index) => setActivePhotoIndex(index)}
        />
      )}

      {/* Pin Confirmation Modal */}
      <PinConfirmModal
        isOpen={Boolean(pinModalMessage)}
        message={pinModalMessage}
        hasExistingPins={pinnedMessages.length > 0}
        otherMemberName={otherMember?.user?.username}
        isGroup={chat.type === "GROUP"}
        onConfirm={handleConfirmPin}
        onClose={() => setPinModalMessage(null)}
      />
    </>
  );
}
