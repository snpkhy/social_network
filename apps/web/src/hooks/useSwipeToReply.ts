"use client";

import { useState, useRef, useCallback } from "react";

interface UseSwipeToReplyOptions {
  onReply?: () => void;
  disabled?: boolean;
  threshold?: number;
}

export function useSwipeToReply({
  onReply,
  disabled = false,
  threshold = 65,
}: UseSwipeToReplyOptions) {
  const [offset, setOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [hasReachedThreshold, setHasReachedThreshold] = useState(false);

  const startXRef = useRef<number>(0);
  const startYRef = useRef<number>(0);
  const axisLockRef = useRef<"horizontal" | "vertical" | null>(null);
  const vibratedRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled) return;
      // Only react to primary pointer (left mouse click or touch)
      if (e.button !== 0 && e.pointerType === "mouse") return;

      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
      axisLockRef.current = null;
      vibratedRef.current = false;
      activePointerIdRef.current = e.pointerId;
    },
    [disabled],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (disabled || activePointerIdRef.current === null) return;
      if (activePointerIdRef.current !== e.pointerId) return;

      const deltaX = e.clientX - startXRef.current;
      const deltaY = e.clientY - startYRef.current;

      // Lock axis if not locked yet
      if (axisLockRef.current === null) {
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);

        if (absY > 8 && absY > absX) {
          axisLockRef.current = "vertical";
          return;
        }

        if (absX > 8 && absX > absY) {
          axisLockRef.current = "horizontal";
          setIsSwiping(true);
        }
      }

      if (axisLockRef.current === "horizontal") {
        // Only allow swiping to the left (pulling message left)
        if (deltaX < 0) {
          // Apply non-linear rubber-band resistance
          const absDx = Math.abs(deltaX);
          const rubberBandOffset = -Math.pow(absDx, 0.82);
          const reached = Math.abs(rubberBandOffset) >= threshold;

          setOffset(rubberBandOffset);
          setHasReachedThreshold(reached);

          if (reached && !vibratedRef.current) {
            vibratedRef.current = true;
            if (typeof window !== "undefined" && "vibrate" in navigator) {
              try {
                navigator.vibrate(12);
              } catch {
                // Ignore vibration errors on unsupported hardware
              }
            }
          } else if (!reached) {
            vibratedRef.current = false;
          }
        } else {
          setOffset(0);
          setHasReachedThreshold(false);
        }
      }
    },
    [disabled, threshold],
  );

  const endDrag = useCallback(
    (e: React.PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;

      if (axisLockRef.current === "horizontal" && hasReachedThreshold) {
        onReply?.();
      }

      activePointerIdRef.current = null;
      axisLockRef.current = null;
      vibratedRef.current = false;
      setIsSwiping(false);
      setOffset(0);
      setHasReachedThreshold(false);
    },
    [hasReachedThreshold, onReply],
  );

  const progress = Math.min(1, Math.abs(offset) / threshold);

  return {
    offset,
    isSwiping,
    progress,
    hasReachedThreshold,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}
