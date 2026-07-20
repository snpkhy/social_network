"use client";

import { useState, useRef, useCallback, useEffect } from "react";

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
  const hasReachedRef = useRef<boolean>(false);
  const onReplyRef = useRef(onReply);

  useEffect(() => {
    onReplyRef.current = onReply;
  }, [onReply]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
      axisLockRef.current = null;
      vibratedRef.current = false;
      hasReachedRef.current = false;
      activePointerIdRef.current = e.pointerId;

      const handleWindowPointerMove = (moveEv: PointerEvent) => {
        if (activePointerIdRef.current === null) return;

        const deltaX = moveEv.clientX - startXRef.current;
        const deltaY = moveEv.clientY - startYRef.current;

        // Lock axis on initial movement (>6px)
        if (axisLockRef.current === null) {
          const absX = Math.abs(deltaX);
          const absY = Math.abs(deltaY);

          if (absY > 6 && absY > absX) {
            axisLockRef.current = "vertical";
            cleanupWindowListeners();
            return;
          }

          if (absX > 6 && absX > absY) {
            axisLockRef.current = "horizontal";
            setIsSwiping(true);
            if (typeof window !== "undefined") {
              window.getSelection()?.removeAllRanges();
            }
          }
        }

        if (axisLockRef.current === "horizontal") {
          if (moveEv.cancelable) {
            moveEv.preventDefault();
          }

          // Clear text selection during swipe
          if (typeof window !== "undefined") {
            window.getSelection()?.removeAllRanges();
          }

          if (deltaX < 0) {
            const absDx = Math.abs(deltaX);
            const rubberBandOffset = -Math.pow(absDx, 0.82);
            const reached = Math.abs(rubberBandOffset) >= threshold;

            hasReachedRef.current = reached;
            setOffset(rubberBandOffset);
            setHasReachedThreshold(reached);

            if (reached && !vibratedRef.current) {
              vibratedRef.current = true;
              if (typeof window !== "undefined" && "vibrate" in navigator) {
                try {
                  navigator.vibrate(12);
                } catch {
                  // Ignore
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
      };

      const handleWindowPointerUp = () => {
        cleanupWindowListeners();

        if (axisLockRef.current === "horizontal") {
          if (typeof window !== "undefined") {
            window.getSelection()?.removeAllRanges();
          }
          if (hasReachedRef.current) {
            onReplyRef.current?.();
          }
        }

        activePointerIdRef.current = null;
        axisLockRef.current = null;
        vibratedRef.current = false;
        hasReachedRef.current = false;
        setIsSwiping(false);
        setOffset(0);
        setHasReachedThreshold(false);
      };

      const cleanupWindowListeners = () => {
        window.removeEventListener("pointermove", handleWindowPointerMove);
        window.removeEventListener("pointerup", handleWindowPointerUp);
        window.removeEventListener("pointercancel", handleWindowPointerUp);
      };

      window.addEventListener("pointermove", handleWindowPointerMove, { passive: false });
      window.addEventListener("pointerup", handleWindowPointerUp);
      window.addEventListener("pointercancel", handleWindowPointerUp);
    },
    [disabled, threshold],
  );

  const progress = Math.min(1, Math.abs(offset) / threshold);

  return {
    offset,
    isSwiping,
    progress,
    hasReachedThreshold,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
    },
  };
}
