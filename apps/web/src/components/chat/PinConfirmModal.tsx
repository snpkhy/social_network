"use client";

import { useState, useEffect } from "react";
import { Pin, X } from "lucide-react";
import type { Message } from "@repo/client-core";
import { getMessagePreviewText } from "./PinnedMessageBar";

interface PinConfirmModalProps {
  isOpen: boolean;
  message: Message | null;
  hasExistingPins?: boolean;
  otherMemberName?: string;
  isGroup?: boolean;
  onConfirm: (keepPrevious: boolean, forEveryone: boolean) => void;
  onClose: () => void;
}

export default function PinConfirmModal({
  isOpen,
  message,
  hasExistingPins = false,
  otherMemberName,
  isGroup = false,
  onConfirm,
  onClose,
}: PinConfirmModalProps) {
  const [forEveryone, setForEveryone] = useState(true);
  const [keepPrevious, setKeepPrevious] = useState(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !message) return null;

  const previewText = getMessagePreviewText(message);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm bg-white/90 backdrop-blur-xl rounded-[28px] p-6 shadow-2xl border border-white/60 flex flex-col gap-4 animate-scale-in">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100/50 transition-all cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-linear-to-tr from-violet-500 to-rose-400 flex items-center justify-center text-white shadow-md shrink-0">
            <Pin size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-800 leading-tight">
              Прикріпити повідомлення
            </h3>
            <p className="text-xs text-gray-500">
              Закріпити це повідомлення вгорі чату?
            </p>
          </div>
        </div>

        <div className="p-3 bg-violet-50/60 rounded-2xl border border-violet-100/80 flex items-start gap-2.5">
          <div className="w-1 self-stretch rounded-full bg-violet-500 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-violet-600 truncate">
              {message.sender?.username ?? "Користувач"}
            </p>
            <p className="text-xs text-gray-700 truncate line-clamp-2 mt-0.5">
              {previewText}
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-gray-700 select-none py-1">
          <input
            type="checkbox"
            checked={forEveryone}
            onChange={(e) => setForEveryone(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-violet-600 focus:ring-violet-400 accent-violet-600 cursor-pointer"
          />
          <span>
            {isGroup
              ? "Закріпити для всіх учасників"
              : otherMemberName
              ? `Закріпити також для ${otherMemberName}`
              : "Закріпити для обох учасників"}
          </span>
        </label>

        {hasExistingPins && (
          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-gray-700 select-none py-1">
            <input
              type="checkbox"
              checked={keepPrevious}
              onChange={(e) => setKeepPrevious(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-violet-600 focus:ring-violet-400 accent-violet-600 cursor-pointer"
            />
            <span>Зберегти попередні закріплені повідомлення</span>
          </label>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-100/80 transition-all cursor-pointer"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(hasExistingPins ? keepPrevious : true, forEveryone);
              onClose();
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-linear-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-semibold hover:brightness-110 active:brightness-95 transition-all shadow-md cursor-pointer"
          >
            Прикріпити
          </button>
        </div>
      </div>
    </div>
  );
}

