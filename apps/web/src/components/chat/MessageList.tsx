'use client';

import { useRef, useEffect } from 'react';
import MessageBubble from '@/components/chat/MessageBubble';
import type { Message } from '@/types/chat';

interface MessageListProps {
  messages: Message[];
  currentUserId: string | undefined;
  loading: boolean;
  isGroup?: boolean;
  roomKey?: CryptoKey | null;
}

export default function MessageList({
  messages,
  currentUserId,
  loading,
  isGroup = false,
  roomKey,
}: MessageListProps) {
  const isInitialLoad = useRef(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    setTimeout(() => {
      if (isInitialLoad.current) {
        if (containerRef.current) {
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
        isInitialLoad.current = false;
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
    }, 0);
  }, [messages]);

  return (
    <div ref={containerRef} className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
      {loading ? (
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-400" />
        </div>
      ) : messages.length === 0 ? (
        <div className="flex items-center justify-center h-full">
          <p className="text-gray-500 text-sm">Немає повідомлень. Напишіть першим!</p>
        </div>
      ) : (
        messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isSent={msg.senderId === currentUserId}
            showSender={isGroup}
            roomKey={roomKey ?? null}
          />
        ))
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}

