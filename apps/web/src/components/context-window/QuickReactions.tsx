"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import EmojiPickerPopover from "./EmojiPickerPopover";

const STORAGE_KEY = "social-network:recent-reactions";
const DEFAULT_REACTIONS = ["❤️", "🌚", "🥰", "😰", "👨‍💻", "😑"];
const MAX_RECENT = 6;

function getRecentReactions(): string[] {
  if (typeof window === "undefined") return DEFAULT_REACTIONS;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as string[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, MAX_RECENT);
      }
    }
  } catch {
    // ignore
  }

  return DEFAULT_REACTIONS;
}

function saveReaction(emoji: string) {
  if (typeof window === "undefined") return;

  try {
    const current = getRecentReactions();
    const updated = [emoji, ...current.filter((e) => e !== emoji)].slice(
      0,
      MAX_RECENT,
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

interface QuickReactionsProps {
  onReaction: (emoji: string) => void;
}

export default function QuickReactions({ onReaction }: QuickReactionsProps) {
  const [showFullPicker, setShowFullPicker] = useState(false);
  const [reactions, setReactions] = useState<string[]>(() => getRecentReactions());

  const handleReaction = (emoji: string) => {
    saveReaction(emoji);
    setReactions(getRecentReactions());
    onReaction(emoji);
  };

  const handleFullPickerSelect = (emoji: string) => {
    saveReaction(emoji);
    setReactions(getRecentReactions());
    onReaction(emoji);
  };

  return (
    <div className="relative px-2.5 pt-2 pb-1">
      <div className="flex items-center gap-1.5 flex-wrap max-w-[min(86vw,340px)] rounded-[22px] bg-white/75 backdrop-blur-xl border border-white/60 px-2.5 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.08)]">
        {reactions.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => handleReaction(emoji)}
            className="w-10 h-10 flex items-center justify-center text-[26px] rounded-full hover:bg-black/5 active:scale-90 transition-all duration-150 cursor-pointer"
          >
            {emoji}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowFullPicker((prev) => !prev)}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-100/60 hover:bg-slate-200/60 text-slate-600 transition-all duration-150 cursor-pointer ml-1 backdrop-blur-md"
        >
          <ChevronRight size={18} strokeWidth={2.5} />
        </button>
      </div>

      <EmojiPickerPopover
        isOpen={showFullPicker}
        onClose={() => setShowFullPicker(false)}
        onEmojiSelect={handleFullPickerSelect}
        align="right"
      />
    </div>
  );
}
