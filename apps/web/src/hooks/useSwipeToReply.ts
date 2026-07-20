"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface UseSwipeToReplyOptions {
  onReply?: (() => void) | undefined;
  disabled?: boolean | undefined;
  threshold?: number | undefined;
}

const MAX_OFFSET = 96; // Increased maximum displacement cap for expressive drag distance

function calcRubberBand(rawPx: number): number {
  if (rawPx <= 0) return 0;
  // Asymptotically approach MAX_OFFSET (96px) smoothly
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
  const [swipeType, setSwipeType] = useState<"pointer" | "wheel">("pointer");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number>(0);
  const startYRef = useRef<number>(0);
  const axisLockRef = useRef<"horizontal" | "vertical" | null>(null);
  const vibratedRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const hasReachedRef = useRef<boolean>(false);
  const wheelAccumulatorRef = useRef<number>(0);
  const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const ignoringWheelUntilRef = useRef<number>(0);
  const onReplyRef = useRef(onReply);

  useEffect(() => {
    onReplyRef.current = onReply;
  }, [onReply]);

  const finishSwipe = useCallback(() => {
    const shouldReply = hasReachedRef.current;

    // Reset UI state FIRST so CSS spring transition glides back smoothly
    activePointerIdRef.current = null;
    axisLockRef.current = null;
    vibratedRef.current = false;
    hasReachedRef.current = false;
    wheelAccumulatorRef.current = 0;
    setIsSwiping(false);
    setOffset(0);
    setHasReachedThreshold(false);

    if (shouldReply) {
      onReplyRef.current?.();
    }
  }, []);

  // Handle trackpad 2-finger horizontal swipe gesture (wheel event)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return;

    const handleWheel = (e: WheelEvent) => {
      // Ignore remaining macOS inertia wheel events after triggering swipe
      if (Date.now() < ignoringWheelUntilRef.current) {
        if (e.cancelable) {
          e.preventDefault();
        }
        return;
      }

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);

      // Lock to 2-finger horizontal swipe when deltaX is dominant
      if (absX > 1.5 && absX > absY) {
        if (e.cancelable) {
          e.preventDefault();
        }

        if (typeof window !== "undefined") {
          window.getSelection()?.removeAllRanges();
        }

        setSwipeType("wheel");

        const delta = Math.abs(e.deltaX);
        wheelAccumulatorRef.current = Math.max(0, wheelAccumulatorRef.current + delta * 0.85);

        const rubberBandOffset = calcRubberBand(wheelAccumulatorRef.current);
        const reached = Math.abs(rubberBandOffset) >= threshold;

        setIsSwiping(true);
        setOffset(rubberBandOffset);
        setHasReachedThreshold(reached);
        hasReachedRef.current = reached;

        if (reached) {
          if (!vibratedRef.current) {
            vibratedRef.current = true;
            if (typeof window !== "undefined" && "vibrate" in navigator) {
              try {
                navigator.vibrate(12);
              } catch {
                // Ignore
              }
            }
          }

          if (wheelTimeoutRef.current) {
            clearTimeout(wheelTimeoutRef.current);
          }

          // Smooth 100ms release window when threshold reached on trackpad
          wheelTimeoutRef.current = setTimeout(() => {
            ignoringWheelUntilRef.current = Date.now() + 400;
            finishSwipe();
          }, 100);
          return;
        }

        if (wheelTimeoutRef.current) {
          clearTimeout(wheelTimeoutRef.current);
        }

        // Smooth 100ms debounce for trackpad finger release
        wheelTimeoutRef.current = setTimeout(() => {
          ignoringWheelUntilRef.current = Date.now() + 300;
          finishSwipe();
        }, 100);
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
    };
  }, [disabled, threshold, finishSwipe]);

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
            setSwipeType("pointer");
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
        }

        finishSwipe();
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
    [disabled, threshold, finishSwipe],
  );

  const progress = Math.min(1, Math.abs(offset) / threshold);

  return {
    containerRef,
    offset,
    isSwiping,
    progress,
    hasReachedThreshold,
    swipeType,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
    },
  };
}
