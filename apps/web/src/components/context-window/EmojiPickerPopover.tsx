"use client";

import { useEffect, useRef } from "react";
import EmojiPicker, { Theme, type EmojiClickData } from "emoji-picker-react";

interface EmojiPickerPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onEmojiSelect: (emoji: string) => void;
}

export default function EmojiPickerPopover({
  isOpen,
  onClose,
  onEmojiSelect,
}: EmojiPickerPopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    onEmojiSelect(emojiData.emoji);
    onClose();
  };

  return (
    <div
      ref={containerRef}
      className="absolute z-[9999] top-full left-0 mt-2 animate-in fade-in zoom-in-95 duration-200 custom-emoji-picker"
    >
      <div
        className="rounded-[16px] overflow-hidden shadow-2xl border border-white/50"
        style={{
          background: "linear-gradient(145deg, rgba(253,242,248,0.97) 0%, rgba(245,235,255,0.97) 50%, rgba(255,245,247,0.97) 100%)",
          backdropFilter: "blur(20px)",
        }}
      >
        <EmojiPicker
          onEmojiClick={handleEmojiClick}
          theme={Theme.LIGHT}
          width={300}
          height={320}
          searchPlaceHolder="Пошук"
          previewConfig={{ showPreview: false }}
          skinTonesDisabled={true}
          lazyLoadEmojis
        />
      </div>
    </div>
  );
}
