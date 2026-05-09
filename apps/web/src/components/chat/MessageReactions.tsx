"use client";

import { useMemo } from "react";
import type { MessageReaction } from "@/types/chat";
import { initialsFromUsername } from "@/lib/userDisplay";
import { getAvatarColorClass } from "@/lib/avatarColors";

type GroupedReaction = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  users: Array<{ username: string; avatarUrl?: string }>;
};

interface MessageReactionsProps {
  reactions: MessageReaction[];
  currentUserId: string | undefined;
  isSent: boolean;
  onToggleReaction: (emoji: string) => void;
}

export default function MessageReactions({
  reactions,
  currentUserId,
  isSent,
  onToggleReaction,
}: MessageReactionsProps) {
  const grouped = useMemo<GroupedReaction[]>(() => {
    const map = new Map<string, GroupedReaction>();

    for (const reaction of reactions) {
      const existing = map.get(reaction.emoji);
      if (existing) {
        existing.count += 1;
        if (reaction.userId === currentUserId) {
          existing.reactedByMe = true;
        }
        if (reaction.user && existing.users.length < 3 && !existing.users.some((u) => u.username === reaction.user?.username)) {
          existing.users.push(reaction.user);
        }
        continue;
      }

      map.set(reaction.emoji, {
        emoji: reaction.emoji,
        count: 1,
        reactedByMe: reaction.userId === currentUserId,
        users: reaction.user ? [reaction.user] : [],
      });
    }

    return Array.from(map.values());
  }, [currentUserId, reactions]);

  if (grouped.length === 0) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-1 ${isSent ? "justify-end" : "justify-start"}`}>
      {grouped.map((group) => (
        <button
          key={group.emoji}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleReaction(group.emoji);
          }}
          className={`inline-flex items-center gap-1.5 rounded-[12px] border p-0.5 pl-2 text-xs font-medium transition-all shadow-md hover:scale-105 active:scale-95 ${
            group.reactedByMe
              ? "bg-violet-500/80 backdrop-blur-md border-violet-400/60 text-white shadow-violet-500/20"
              : "bg-white/80 backdrop-blur-md border-white/60 text-slate-700 shadow-black/5 hover:bg-white"
          }`}
        >
          <span className="text-[15px] leading-none mb-px">{group.emoji}</span>
          {group.users.length > 0 && (
            <div className="flex -space-x-1.5 mr-0.5">
              {group.users.map((user, i) => {
                const avatarInitials = initialsFromUsername(user.username);
                const colorClass = getAvatarColorClass(user.username);
                return (
                  <div
                    key={user.username}
                    className={`w-5 h-5 rounded-full border border-white flex items-center justify-center text-[8px] text-white font-bold shrink-0 ${colorClass}`}
                    style={{ zIndex: 10 - i }}
                  >
                    {avatarInitials}
                  </div>
                );
              })}
            </div>
          )}
          {group.count > 3 && (
            <span className="pr-1.5 font-bold text-[11px]">{group.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
