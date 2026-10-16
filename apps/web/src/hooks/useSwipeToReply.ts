"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface UseSwipeToReplyOptions {
  onReply?: (() => void) | undefined;
  disabled?: boolean | undefined;
  threshold?: number | undefined;
}

const MAX_OFFSET = 96;

function calcRubberBand(rawPx: number): number {
  if (rawPx <= 0) return 0;
  return -MAX_OFFSET * (1 - Math.exp(-rawPx / 75));
}

export function useSwipeToReply({
  onReply,
  disabled = false,
  threshold = 60,
}: UseSwipeToReplyOptions) {
  const [offset, setOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [hasReachedThreshold, setHasReachedThreshold] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const axisLockRef = useRef<"horizontal" | "vertical" | null>(null);
  const vibratedRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const hasReachedRef = useRef(false);
  const onReplyRef = useRef(onReply);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    onReplyRef.current = onReply;
  }, [onReply]);

  const finishSwipe = useCallback(() => {
    const shouldReply = hasReachedRef.current;

    cleanupListenersRef.current?.();
    activePointerIdRef.current = null;
    axisLockRef.current = null;
    vibratedRef.current = false;
    hasReachedRef.current = false;
    setIsSwiping(false);
    setOffset(0);
    setHasReachedThreshold(false);

    if (shouldReply) {
      onReplyRef.current?.();
    }
  }, []);

  useEffect(() => {
    if (disabled) {
      cleanupListenersRef.current?.();
      activePointerIdRef.current = null;
      axisLockRef.current = null;
      vibratedRef.current = false;
      hasReachedRef.current = false;
      setIsSwiping(false);
      setOffset(0);
      setHasReachedThreshold(false);
    }
  }, [disabled]);

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
      activePointerIdRef.current = null;
    };
  }, []);

  // Shared vibration helper
  const tryVibrate = useCallback(() => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore
      }
    }
  }, []);

  // Handle pointer/touch/mouse drag
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (activePointerIdRef.current !== null) return;

      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
      axisLockRef.current = null;
      vibratedRef.current = false;
      hasReachedRef.current = false;
      activePointerIdRef.current = e.pointerId;

      const handleWindowPointerMove = (moveEv: PointerEvent) => {
        if (activePointerIdRef.current === null) return;
        if (moveEv.pointerId !== activePointerIdRef.current) return;

        const deltaX = moveEv.clientX - startXRef.current;
        const deltaY = moveEv.clientY - startYRef.current;

        if (axisLockRef.current === null) {
          const absX = Math.abs(deltaX);
          const absY = Math.abs(deltaY);

          if (absY > 6 && absY > absX) {
            axisLockRef.current = "vertical";
            cleanupWindowListeners();
            activePointerIdRef.current = null;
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
          if (moveEv.cancelable) moveEv.preventDefault();

          if (typeof window !== "undefined") {
            window.getSelection()?.removeAllRanges();
          }

          if (deltaX < 0) {
            const absDx = Math.abs(deltaX);
            const rubberBandOffset = calcRubberBand(absDx);
            const reached = Math.abs(rubberBandOffset) >= threshold;

            hasReachedRef.current = reached;
            setOffset(rubberBandOffset);
            setHasReachedThreshold(reached);

            if (reached && !vibratedRef.current) {
              vibratedRef.current = true;
              tryVibrate();
            } else if (!reached) {
              vibratedRef.current = false;
            }
          } else {
            setOffset(0);
            setHasReachedThreshold(false);
          }
        }
      };

      const handleWindowPointerUp = (upEv: PointerEvent) => {
        if (activePointerIdRef.current !== null && upEv.pointerId !== activePointerIdRef.current) {
          return;
        }

        cleanupWindowListeners();

        if (axisLockRef.current === "horizontal") {
          if (typeof window !== "undefined") {
            window.getSelection()?.removeAllRanges();
          }
        }

        finishSwipe();
      };

      const cleanupWindowListeners = () => {
        window.removeEventListener("pointermove", handleWindowPointerMove);
        window.removeEventListener("pointerup", handleWindowPointerUp);
        window.removeEventListener("pointercancel", handleWindowPointerUp);
        cleanupListenersRef.current = null;
      };

      cleanupListenersRef.current = cleanupWindowListeners;

      window.addEventListener("pointermove", handleWindowPointerMove, { passive: false });
      window.addEventListener("pointerup", handleWindowPointerUp);
      window.addEventListener("pointercancel", handleWindowPointerUp);
    },
    [disabled, threshold, finishSwipe, tryVibrate],
  );

  const progress = Math.min(1, Math.abs(offset) / threshold);

  return {
    containerRef,
    offset,
    isSwiping,
    progress,
    hasReachedThreshold,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
    },
  };
}
