"use client";

import { useEffect, useState, useRef, type ReactNode } from "react";
import { Minus } from "lucide-react";
import type { CallStatus } from "./CallProvider";
import LiquidGlassBackground from "./LiquidGlassBackground";

interface BaseCallModalProps {
  status: CallStatus;
  containerClassName?: string;
  children: ReactNode;
  onMinimize?: (() => void) | undefined;
}

export default function BaseCallModal({
  status,
  containerClassName,
  children,
  onMinimize,
}: BaseCallModalProps) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const elementStart = useRef({ x: 0, y: 0 });
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const modal = modalRef.current;
      if (modal) {
        const modalWidth = modal.offsetWidth;
        const modalHeight = modal.offsetHeight;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const minX = -Math.max(0, (viewportWidth - modalWidth) / 2);
        const maxX = Math.max(0, (viewportWidth - modalWidth) / 2);
        const minY = -Math.max(0, (viewportHeight - modalHeight) / 2);
        const maxY = Math.max(0, (viewportHeight - modalHeight) / 2);

        const dx = e.clientX - dragStart.current.x;
        const dy = e.clientY - dragStart.current.y;

        const targetX = elementStart.current.x + dx;
        const targetY = elementStart.current.y + dy;

        setPosition({
          x: Math.max(minX, Math.min(maxX, targetX)),
          y: Math.max(minY, Math.min(maxY, targetY)),
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const modal = modalRef.current;
      if (modal) {
        const modalWidth = modal.offsetWidth;
        const modalHeight = modal.offsetHeight;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const minX = -Math.max(0, (viewportWidth - modalWidth) / 2);
        const maxX = Math.max(0, (viewportWidth - modalWidth) / 2);
        const minY = -Math.max(0, (viewportHeight - modalHeight) / 2);
        const maxY = Math.max(0, (viewportHeight - modalHeight) / 2);

        const touch = e.touches[0];
        const dx = touch.clientX - dragStart.current.x;
        const dy = touch.clientY - dragStart.current.y;

        const targetX = elementStart.current.x + dx;
        const targetY = elementStart.current.y + dy;

        setPosition({
          x: Math.max(minX, Math.min(maxX, targetX)),
          y: Math.max(minY, Math.min(maxY, targetY)),
        });
      }
    };

    const handleTouchEnd = () => {
      setIsDragging(false);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("touchend", handleTouchEnd);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isDragging]);

  // Keep the modal inside the viewport during resizing or layout changes (minimized vs expanded)
  useEffect(() => {
    const modal = modalRef.current;
    if (!modal) return;

    const clampPosition = () => {
      const modalWidth = modal.offsetWidth;
      const modalHeight = modal.offsetHeight;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      setPosition((prev) => {
        const minX = -Math.max(0, (viewportWidth - modalWidth) / 2);
        const maxX = Math.max(0, (viewportWidth - modalWidth) / 2);
        const minY = -Math.max(0, (viewportHeight - modalHeight) / 2);
        const maxY = Math.max(0, (viewportHeight - modalHeight) / 2);

        const clampedX = Math.max(minX, Math.min(maxX, prev.x));
        const clampedY = Math.max(minY, Math.min(maxY, prev.y));

        if (clampedX === prev.x && clampedY === prev.y) {
          return prev;
        }
        return { x: clampedX, y: clampedY };
      });
    };

    // ResizeObserver catches modal resizing (like min/max changes or content layout transitions)
    const resizeObserver = new ResizeObserver(() => {
      clampPosition();
    });
    resizeObserver.observe(modal);

    // Window resize event catches viewport width/height adjustments
    window.addEventListener("resize", clampPosition);

    // Initial check
    clampPosition();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", clampPosition);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    // Prevent dragging on interactive elements like buttons, inputs, and videos
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("video") || target.closest("a")) {
      return;
    }
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
    elementStart.current = { ...position };
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("video") || target.closest("a")) {
      return;
    }
    const touch = e.touches[0];
    setIsDragging(true);
    dragStart.current = { x: touch.clientX, y: touch.clientY };
    elementStart.current = { ...position };
  };

  return (
    <div
      className={`fixed inset-0 z-[1000] flex items-center justify-center transition-colors duration-300 ${
        status === "incoming"
          ? "bg-black/60 backdrop-blur-md pointer-events-auto"
          : "bg-transparent pointer-events-none"
      }`}
    >
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin-conic {
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes pulse-dot {
          0%, 100% {
            opacity: 0.4;
            transform: scale(0.85);
          }
          50% {
            opacity: 1;
            transform: scale(1.15);
          }
        }

        @keyframes wave-animation {
          0%, 100% {
            height: 6px;
            opacity: 0.3;
          }
          50% {
            height: 24px;
            opacity: 0.85;
          }
        }

        .animate-spin-conic {
          animation: spin-conic 4s linear infinite;
        }

        .animate-pulse-dot {
          animation: pulse-dot 1.4s ease-in-out infinite;
        }

        .animate-wave {
          animation: wave-animation 1.2s ease-in-out infinite;
        }
      `}} />
      <div
        ref={modalRef}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        style={{
          transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
        }}
        className={`fixed left-1/2 top-1/2 pointer-events-auto select-none ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {/* Modal Glass Container */}
        <div
          className={`relative bg-transparent shadow-[0_25px_60px_-15px_rgba(120,70,160,0.22)] rounded-2xl p-8 flex flex-col items-center text-purple-950 overflow-hidden transition-all duration-300 ${
            containerClassName ?? "w-[450px] md:w-[520px] max-w-[95vw]"
          }`}
        >
          {/* WebGL Refraction Background */}
          <LiquidGlassBackground />
          
          {/* Minimize button (Toolbar) */}
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-purple-950/10 hover:bg-purple-950/20 border border-purple-950/15 text-purple-950/70 hover:text-purple-950 transition-all cursor-pointer z-20 hover:scale-105 active:scale-95 flex items-center justify-center"
              aria-label="Згорнути"
            >
              <Minus size={14} />
            </button>
          )}

          {children}
        </div>
      </div>
    </div>
  );
}
