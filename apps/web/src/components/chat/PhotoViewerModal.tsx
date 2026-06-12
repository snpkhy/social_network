"use client";

import { useEffect, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, Download } from "lucide-react";

interface ViewerImage {
  messageId: string;
  url: string;
  senderName: string;
  createdAt: string;
  caption?: string | null;
}

interface PhotoViewerModalProps {
  images: ViewerImage[];
  activeIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

export default function PhotoViewerModal({
  images,
  activeIndex,
  onClose,
  onNavigate,
}: PhotoViewerModalProps) {
  const total = images.length;
  const activeImage = images[activeIndex];

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    const nextIndex = (activeIndex - 1 + total) % total;
    onNavigate(nextIndex);
  }, [activeIndex, total, onNavigate]);

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    const nextIndex = (activeIndex + 1) % total;
    onNavigate(nextIndex);
  }, [activeIndex, total, onNavigate]);

  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, handlePrev, handleNext]);

  if (!activeImage) return null;

  const formattedDate = new Date(activeImage.createdAt).toLocaleString("uk-UA", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

  const handleDownload = async () => {
    try {
      const response = await fetch(activeImage.url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const fileName = activeImage.url.split("/").pop() || "photo.jpg";
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      window.open(activeImage.url, "_blank");
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-between bg-black/85 backdrop-blur-xl select-none transition-all duration-300">
      {/* Top Header Controls */}
      <div 
        className="w-full px-6 py-4 flex items-center justify-between z-10 bg-gradient-to-b from-black/55 to-transparent"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-white/60 text-sm font-medium">
          Фото {activeIndex + 1} із {total}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleDownload}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all duration-200"
            title="Завантажити"
          >
            <Download size={18} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all duration-200"
            title="Закрити"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Image View Area */}
      <div 
        className="relative flex-1 flex items-center justify-center px-4 md:px-16 min-h-0 cursor-zoom-out"
        onClick={onClose}
      >
        {/* Previous Button */}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            className="absolute left-4 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all duration-200 backdrop-blur-md border border-white/10 active:scale-95 cursor-pointer"
            aria-label="Попереднє фото"
          >
            <ChevronLeft size={24} />
          </button>
        )}

        {/* Current Image */}
        <div 
          className="max-w-full max-h-full flex items-center justify-center p-2 cursor-default"
          onClick={(e) => e.stopPropagation()}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeImage.url}
            alt={activeImage.caption || "Photo View"}
            className="max-w-full max-h-[75vh] md:max-h-[80vh] object-contain rounded-lg shadow-2xl select-none pointer-events-none transition-all duration-350"
          />
        </div>

        {/* Next Button */}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            className="absolute right-4 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all duration-200 backdrop-blur-md border border-white/10 active:scale-95 cursor-pointer"
            aria-label="Наступне фото"
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>

      {/* Bottom Information Overlay */}
      <div 
        className="w-full p-6 md:px-8 py-5 bg-gradient-to-t from-black/75 to-transparent border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4 z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center md:items-start text-center md:text-left">
          <span className="text-white font-semibold text-base">
            {activeImage.senderName}
          </span>
          <span className="text-white/50 text-xs mt-0.5">
            {formattedDate}
          </span>
        </div>

        {activeImage.caption && (
          <div className="max-w-xl bg-black/45 border border-white/15 px-5 py-3 rounded-2xl backdrop-blur-md text-white text-sm leading-relaxed text-center shadow-lg font-medium break-words max-h-24 overflow-y-auto select-text">
            {activeImage.caption}
          </div>
        )}

        <div className="hidden md:block w-32" /> {/* Layout balancer */}
      </div>
    </div>
  );
}
