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
  const wheelAccumulatorRef = useRef(0);
  const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const ignoringWheelUntilRef = useRef(0);
  const onReplyRef = useRef(onReply);

  // Frame-sync references for high-frequency wheel events
  const rAFRef = useRef<number | null>(null);
  const pendingOffsetRef = useRef<number | null>(null);

  useEffect(() => {
    onReplyRef.current = onReply;
  }, [onReply]);

  const finishSwipe = useCallback(() => {
    const shouldReply = hasReachedRef.current;

    if (rAFRef.current !== null) {
      cancelAnimationFrame(rAFRef.current);
      rAFRef.current = null;
    }
    pendingOffsetRef.current = null;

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

  // Handle trackpad 2-finger horizontal swipe (wheel events)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || disabled) return;

    const handleWheel = (e: WheelEvent) => {
      if (Date.now() < ignoringWheelUntilRef.current) {
        if (e.cancelable) e.preventDefault();
        return;
      }

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);

      // Lock to 2-finger horizontal swipe when deltaX is dominant
      if (absX > 1.5 && absX > absY) {
        if (e.cancelable) e.preventDefault();

        if (typeof window !== "undefined") {
          window.getSelection()?.removeAllRanges();
        }

        // e.deltaX > 0 means swiping left on trackpad (natural scroll).
        // Accumulate directional delta so moving fingers back reduces offset smoothly!
        const directionalDelta = e.deltaX;
        wheelAccumulatorRef.current = Math.max(
          0,
          wheelAccumulatorRef.current + directionalDelta * 0.9,
        );

        const rubberBandOffset = calcRubberBand(wheelAccumulatorRef.current);
        const reached = Math.abs(rubberBandOffset) >= threshold;

        pendingOffsetRef.current = rubberBandOffset;

        // Schedule state update synced to screen refresh rate (max 1 update per frame)
        if (rAFRef.current === null) {
          rAFRef.current = requestAnimationFrame(() => {
            if (pendingOffsetRef.current !== null) {
              const currentOffset = pendingOffsetRef.current;

              setIsSwiping(currentOffset < 0);
              setOffset(currentOffset);
              setHasReachedThreshold(reached);
              hasReachedRef.current = reached;

              if (reached && !vibratedRef.current) {
                vibratedRef.current = true;
                tryVibrate();
              } else if (!reached) {
                vibratedRef.current = false;
              }
            }
            rAFRef.current = null;
          });
        }

        if (wheelTimeoutRef.current) {
          clearTimeout(wheelTimeoutRef.current);
        }

        // If threshold reached: trigger reply & snap back IMMEDIATELY (0ms delay)!
        if (reached) {
          ignoringWheelUntilRef.current = Date.now() + 500;
          finishSwipe();
          return;
        }

        // If threshold not reached: allow 200ms window so user can hold position on trackpad
        wheelTimeoutRef.current = setTimeout(() => {
          finishSwipe();
        }, 200);
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
      if (rAFRef.current !== null) {
        cancelAnimationFrame(rAFRef.current);
        rAFRef.current = null;
      }
    };
  }, [disabled, threshold, finishSwipe, tryVibrate]);

  // Handle pointer/touch/mouse drag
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
