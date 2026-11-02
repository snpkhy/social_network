'use client';

import { useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import MessageBubble from '@/components/chat/MessageBubble';
import type { Message } from '@repo/client-core';

interface MessageListProps {
  chatId: string;
  messages: Message[];
  currentUserId: string | undefined;
  loading: boolean;
  onToggleReaction: (messageId: string, emoji: string) => void;
  isGroup?: boolean;
  isSelecting?: boolean;
  selectedIds?: string[];
  onToggleSelect?: (messageId: string) => void;
  onImageClick?: (messageId: string) => void;
  highlightedMessageId?: string | null;
  onReply?: (message: Message) => void;
  onScrollToMessage?: (messageId: string) => void;
  hasOlderMessages?: boolean;
  loadingOlderMessages?: boolean;
  onLoadOlderMessages?: () => void;
}

// Наскільки близько до верху треба доскролити, щоб підвантажити старші.
const LOAD_OLDER_THRESHOLD_PX = 200;

export default function MessageList({
  chatId,
  messages,
  currentUserId,
  loading,
  onToggleReaction,
  isGroup = false,
  isSelecting = false,
  selectedIds = [],
  onToggleSelect,
  onImageClick,
  highlightedMessageId,
  onReply,
  onScrollToMessage,
  hasOlderMessages = false,
  loadingOlderMessages = false,
  onLoadOlderMessages,
}: MessageListProps) {
  // Список не перемонтовується при зміні чату, тож початковий скрол донизу
  // відстежуємо для кожного відкриття чату окремо.
  const scrolledChatIdRef = useRef<string | null>(null);
  const renderedChatIdRef = useRef<string | null>(null);
  // Найстаріше повідомлення, для якого вже пробували автодовантаження: якщо
  // запит упав, не повторюємо його в циклі, поки користувач не проскролить.
  const autoFillAttemptRef = useRef<string | undefined>(undefined);
  const prevLengthRef = useRef(0);
  const prevLastIdRef = useRef<string | undefined>(undefined);
  const prevFirstRef = useRef<{ id?: string; chatId?: string }>({});
  // Розміри контейнера до останньої зміни DOM — щоб після додавання старшої
  // сторінки зверху лишити ті самі повідомлення на тому самому місці.
  const scrollAnchorRef = useRef({ scrollHeight: 0, scrollTop: 0 });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const messageById = useMemo(
    () => new Map(messages.map((message) => [message.id, message])),
    [messages],
  );

  const firstMessage = messages[0];
  const lastMessageId = messages[messages.length - 1]?.id;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (renderedChatIdRef.current !== chatId) {
      renderedChatIdRef.current = chatId;
      scrolledChatIdRef.current = null;
      autoFillAttemptRef.current = undefined;
      prevFirstRef.current = {};
    }

    const prevFirst = prevFirstRef.current;
    const isFirstRenderOfChat =
      firstMessage !== undefined && scrolledChatIdRef.current !== chatId;
    const olderPagePrepended =
      !isFirstRenderOfChat &&
      firstMessage !== undefined &&
      prevFirst.id !== undefined &&
      prevFirst.id !== firstMessage.id &&
      messageById.has(prevFirst.id);

    if (isFirstRenderOfChat) {
      container.scrollTop = container.scrollHeight;
      scrolledChatIdRef.current = chatId;
    } else if (olderPagePrepended) {
      const anchor = scrollAnchorRef.current;
      container.scrollTop =
        container.scrollHeight - anchor.scrollHeight + anchor.scrollTop;
    }

    prevFirstRef.current = { id: firstMessage?.id, chatId: firstMessage?.chatId };
    scrollAnchorRef.current = {
      scrollHeight: container.scrollHeight,
      scrollTop: container.scrollTop,
    };
  }, [chatId, firstMessage, messageById]);

  // Перша сторінка не заповнила екран — скролу немає, тож довантажуємо одразу.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || loading || !hasOlderMessages || loadingOlderMessages) return;
    const attemptKey = `${chatId}:${firstMessage?.id}`;
    if (
      container.scrollHeight <= container.clientHeight &&
      autoFillAttemptRef.current !== attemptKey
    ) {
      autoFillAttemptRef.current = attemptKey;
      onLoadOlderMessages?.();
    }
  }, [chatId, firstMessage, loading, hasOlderMessages, loadingOlderMessages, onLoadOlderMessages]);

  const handleScroll = () => {
    const container = containerRef.current;
    if (!container) return;

    scrollAnchorRef.current = {
      scrollHeight: container.scrollHeight,
      scrollTop: container.scrollTop,
    };

    if (
      hasOlderMessages &&
      !loadingOlderMessages &&
      container.scrollTop < LOAD_OLDER_THRESHOLD_PX
    ) {
      onLoadOlderMessages?.();
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const newCount = messages.length;
    const previousCount = prevLengthRef.current;
    prevLengthRef.current = newCount;
    const previousLastId = prevLastIdRef.current;
    prevLastIdRef.current = lastMessageId;

    // Only auto-scroll when a NEW message appears at the bottom (length grew
    // and the last message changed — an older page prepended on top does not count).
    if (newCount <= previousCount || lastMessageId === previousLastId) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom > 120) return;

    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 0);
  }, [messages, lastMessageId]);

  // Handle scrolling to highlighted message
  useEffect(() => {
    if (!highlightedMessageId || !containerRef.current) return;
    const el = containerRef.current.querySelector<HTMLElement>(
      `[data-message-id="${highlightedMessageId}"]`,
    );
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedMessageId]);

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col"
    >
      {loadingOlderMessages && (
        // h-0 + sticky: спінер не змінює висоту контенту, тож не зсуває скрол.
        <div className="sticky top-0 h-0 z-10 flex justify-center" aria-live="polite">
          <div
            role="status"
            aria-label="Завантаження старіших повідомлень"
            className="animate-spin rounded-full h-6 w-6 border-b-2 border-violet-400"
          />
        </div>
      )}
      {loading ? (
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-400" />
        </div>
      ) : messages.length === 0 ? (
        <div className="flex items-center justify-center h-full">
          <p className="text-gray-500 text-sm">Немає повідомлень. Напишіть першим!</p>
        </div>
      ) : (
        messages.map((msg, index) => {
          const prevMsg = messages[index - 1];
          const nextMsg = messages[index + 1];

          const isSameSenderAsPrev = prevMsg && prevMsg.senderId === msg.senderId;
          const isSameSenderAsNext = nextMsg && nextMsg.senderId === msg.senderId;
          const isHighlighted = highlightedMessageId === msg.id;

          return (
            <div
              key={msg.id}
              data-message-id={msg.id}
              className={`w-full transition-all duration-500 rounded-2xl py-1.5 px-2 ${
                isSameSenderAsPrev ? 'mt-1' : 'mt-3'
              } ${index === 0 ? 'mt-auto' : ''} ${
                isHighlighted
                  ? 'ring-2 ring-violet-400/80 bg-violet-500/15 shadow-[0_0_20px_rgba(139,92,246,0.2)]'
                  : 'ring-0 bg-transparent'
              }`}
            >
              <MessageBubble
                message={msg}
                replyTarget={
                  (msg.replyToMessageId
                     ? messageById.get(msg.replyToMessageId)
                     : undefined) ?? undefined
                 }
                isSent={msg.senderId === currentUserId}
                currentUserId={currentUserId}
                onToggleReaction={onToggleReaction}
                showSender={isGroup && !isSameSenderAsPrev}
                isSelecting={isSelecting}
                isSelected={selectedIds.includes(msg.id)}
                onToggleSelect={onToggleSelect}
                isFirstInGroup={!isSameSenderAsPrev}
                isLastInGroup={!isSameSenderAsNext}
                onImageClick={onImageClick}
                onReply={onReply}
                onScrollToMessage={onScrollToMessage}
              />
            </div>
          );
        })
      )}
      <div ref={messagesEndRef} className="h-1" />
    </div>
  );
}
