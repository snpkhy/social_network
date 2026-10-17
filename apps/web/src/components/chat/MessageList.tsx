'use client';

import { useRef, useEffect, useMemo } from 'react';
import MessageBubble from '@/components/chat/MessageBubble';
import type { Message } from '@/types/chat';

interface MessageListProps {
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
}

export default function MessageList({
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
}: MessageListProps) {
  const isInitialLoad = useRef(true);
  const prevLengthRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const messageById = useMemo(
    () => new Map(messages.map((message) => [message.id, message])),
    [messages],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const wasInitial = isInitialLoad.current;
    const newCount = messages.length;
    const previousCount = prevLengthRef.current;
    prevLengthRef.current = newCount;

    if (wasInitial) {
      setTimeout(() => {
        if (containerRef.current) {
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
        isInitialLoad.current = false;
      }, 0);
      return;
    }

    // Only auto-scroll when a NEW message appears (length grew).
    if (newCount <= previousCount) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom > 120) return;

    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 0);
  }, [messages]);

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
    <div ref={containerRef} className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col">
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
