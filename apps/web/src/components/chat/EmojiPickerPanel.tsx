"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import EmojiPicker, { Theme, type EmojiClickData } from "emoji-picker-react";

interface EmojiPickerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onEmojiSelect: (emoji: string) => void;
  /** Ref to the toggle button so click-outside logic can exclude it */
  toggleButtonRef: React.RefObject<HTMLButtonElement | null>;
}

/**
 * Floating emoji picker panel positioned above the message input bar.
 * Stays open after selection so the user can pick multiple emojis in a row.
 * Reuses the project's `.custom-emoji-picker` CSS overrides from globals.css.
 */
export default function EmojiPickerPanel({
  isOpen,
  onClose,
  onEmojiSelect,
  toggleButtonRef,
}: EmojiPickerPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pickerSize, setPickerSize] = useState({ width: 350, height: 400 });

  // Responsive sizing
  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateSize = () => {
      const width = Math.min(350, Math.max(280, window.innerWidth - 24));
      const height = Math.min(400, Math.max(300, window.innerHeight - 200));
      setPickerSize({ width, height });
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Click-outside & Escape to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;

      // Don't close if clicking the toggle button (it handles its own toggle)
      if (toggleButtonRef.current?.contains(target)) return;

      if (containerRef.current && !containerRef.current.contains(target)) {
        onClose();
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose, toggleButtonRef]);

  const handleEmojiClick = useCallback(
    (emojiData: EmojiClickData) => {
      onEmojiSelect(emojiData.emoji);
      // Panel stays open — user can pick multiple emojis
    },
    [onEmojiSelect],
  );

  if (!isOpen) return null;

  return (
    <div
      ref={containerRef}
      className="absolute bottom-full right-0 mb-2 z-50 animate-in fade-in zoom-in-95 duration-200 custom-emoji-picker"
    >
      <div
        className="rounded-2xl overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.12)] border border-white/60"
        style={{
          background:
            "linear-gradient(135deg, rgba(255, 255, 255, 0.92) 0%, rgba(248, 250, 255, 0.88) 100%)",
          backdropFilter: "blur(24px)",
        }}
      >
        <EmojiPicker
          onEmojiClick={handleEmojiClick}
          theme={Theme.LIGHT}
          width={pickerSize.width}
          height={pickerSize.height}
          searchPlaceHolder="Пошук емодзі..."
          searchDisabled={false}
          previewConfig={{ showPreview: false }}
          skinTonesDisabled
          lazyLoadEmojis
        />
      </div>
    </div>
  );
}
