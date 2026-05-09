"use client";

import { useEffect, useRef } from "react";
import EmojiPicker, { Theme, type EmojiClickData } from "emoji-picker-react";
import { useState } from "react";

interface EmojiPickerPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onEmojiSelect: (emoji: string) => void;
  align?: "left" | "right";
}

export default function EmojiPickerPopover({
  isOpen,
  onClose,
  onEmojiSelect,
  align = "left",
}: EmojiPickerPopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pickerSize, setPickerSize] = useState({ width: 300, height: 320 });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const updateSize = () => {
      const width = Math.min(300, Math.max(240, window.innerWidth - 24));
      const height = Math.min(320, Math.max(260, window.innerHeight - 180));
      setPickerSize({ width, height });
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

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
      className={`absolute z-[9999] top-full mt-2 animate-in fade-in zoom-in-95 duration-200 custom-emoji-picker ${
        align === "right" ? "right-0" : "left-0"
      }`}
    >
      <div
        className="rounded-[16px] overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.1)] border border-white/60"
        style={{
          background:
            "linear-gradient(135deg, rgba(255, 255, 255, 0.85) 0%, rgba(248, 250, 255, 0.8) 100%)",
          backdropFilter: "blur(24px)",
        }}
      >
        <EmojiPicker
          onEmojiClick={handleEmojiClick}
          theme={Theme.LIGHT}
          width={pickerSize.width}
          height={pickerSize.height}
          searchPlaceHolder="Пошук"
          previewConfig={{ showPreview: false }}
          skinTonesDisabled={true}
          lazyLoadEmojis
        />
      </div>
    </div>
  );
}
