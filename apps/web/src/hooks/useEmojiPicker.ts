"use client";

import { useState, useCallback, type RefObject } from "react";

/**
 * Manages emoji picker open/close state and cursor-position emoji insertion
 * into a text input element.
 */
export function useEmojiPicker(
  inputRef: RefObject<HTMLInputElement | null>,
  onMessageChange: (value: string) => void,
) {
  const [isOpen, setIsOpen] = useState(false);

  const toggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  /**
   * Inserts an emoji string at the current cursor position inside the input.
   * Falls back to appending at the end if selectionStart is unavailable.
   * After insertion the cursor is placed right after the inserted emoji.
   */
  const insertEmoji = useCallback(
    (emoji: string) => {
      const input = inputRef.current;
      if (!input) {
        // No input ref — just append
        onMessageChange(emoji);
        return;
      }

      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      const before = input.value.slice(0, start);
      const after = input.value.slice(end);
      const newValue = before + emoji + after;

      // Update React state
      onMessageChange(newValue);

      // Restore cursor position after React re-renders
      requestAnimationFrame(() => {
        const cursorPos = start + emoji.length;
        input.setSelectionRange(cursorPos, cursorPos);
        input.focus();
      });
    },
    [inputRef, onMessageChange],
  );

  return { isOpen, toggle, close, insertEmoji } as const;
}
