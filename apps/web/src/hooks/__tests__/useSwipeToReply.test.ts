import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { useSwipeToReply } from "../useSwipeToReply";

describe("useSwipeToReply", () => {
  it("initializes with default state", () => {
    const { result } = renderHook(() => useSwipeToReply({}));

    expect(result.current.offset).toBe(0);
    expect(result.current.isSwiping).toBe(false);
    expect(result.current.hasReachedThreshold).toBe(false);
    expect(result.current.progress).toBe(0);
  });

  it("ignores secondary pointerdown while active gesture is in progress", () => {
    const { result } = renderHook(() => useSwipeToReply({ threshold: 60 }));

    act(() => {
      result.current.pointerHandlers.onPointerDown({
        clientX: 100,
        clientY: 100,
        button: 0,
        pointerType: "touch",
        pointerId: 1,
      } as unknown as React.PointerEvent);
    });

    // Secondary touch from another finger
    act(() => {
      result.current.pointerHandlers.onPointerDown({
        clientX: 200,
        clientY: 100,
        button: 0,
        pointerType: "touch",
        pointerId: 2,
      } as unknown as React.PointerEvent);
    });

    // Move pointer 2 (should be ignored)
    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 50,
          clientY: 100,
          pointerId: 2,
        }),
      );
    });

    expect(result.current.isSwiping).toBe(false);

    // Move pointer 1 (primary active pointer)
    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 50,
          clientY: 100,
          pointerId: 1,
        }),
      );
    });

    expect(result.current.isSwiping).toBe(true);
    expect(result.current.offset).toBeLessThan(0);
  });

  it("resets visual state when disabled becomes true", () => {
    const disabled = false;
    const { result, rerender } = renderHook(
      ({ isDisabled }) => useSwipeToReply({ disabled: isDisabled, threshold: 60 }),
      { initialProps: { isDisabled: disabled } },
    );

    act(() => {
      result.current.pointerHandlers.onPointerDown({
        clientX: 100,
        clientY: 100,
        button: 0,
        pointerType: "touch",
        pointerId: 1,
      } as unknown as React.PointerEvent);
    });

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 20,
          clientY: 100,
          pointerId: 1,
        }),
      );
    });

    expect(result.current.isSwiping).toBe(true);
    expect(result.current.offset).toBeLessThan(0);

    // Disabled becomes true (e.g. selection mode enabled)
    rerender({ isDisabled: true });

    expect(result.current.isSwiping).toBe(false);
    expect(result.current.offset).toBe(0);
    expect(result.current.hasReachedThreshold).toBe(false);
  });

  it("triggers onReply when threshold is reached and released", () => {
    const onReply = vi.fn();
    const { result } = renderHook(() => useSwipeToReply({ onReply, threshold: 30 }));

    act(() => {
      result.current.pointerHandlers.onPointerDown({
        clientX: 200,
        clientY: 100,
        button: 0,
        pointerType: "touch",
        pointerId: 1,
      } as unknown as React.PointerEvent);
    });

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 50,
          clientY: 100,
          pointerId: 1,
        }),
      );
    });

    expect(result.current.hasReachedThreshold).toBe(true);

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointerup", {
          pointerId: 1,
        }),
      );
    });

    expect(onReply).toHaveBeenCalledTimes(1);
    expect(result.current.offset).toBe(0);
    expect(result.current.isSwiping).toBe(false);
  });

  it("suppresses synthetic click immediately after horizontal swipe", () => {
    const { result } = renderHook(() => useSwipeToReply({ threshold: 30 }));

    act(() => {
      result.current.pointerHandlers.onPointerDown({
        clientX: 200,
        clientY: 100,
        button: 0,
        pointerType: "touch",
        pointerId: 1,
      } as unknown as React.PointerEvent);
    });

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 120,
          clientY: 100,
          pointerId: 1,
        }),
      );
    });

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointerup", {
          pointerId: 1,
        }),
      );
    });

    const stopPropagation = vi.fn();
    const preventDefault = vi.fn();

    act(() => {
      result.current.pointerHandlers.onClickCapture({
        stopPropagation,
        preventDefault,
      } as unknown as React.MouseEvent);
    });

    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalledTimes(1);

    // Subsequent normal click is not suppressed
    const nextStopPropagation = vi.fn();
    act(() => {
      result.current.pointerHandlers.onClickCapture({
        stopPropagation: nextStopPropagation,
        preventDefault: vi.fn(),
      } as unknown as React.MouseEvent);
    });

    expect(nextStopPropagation).not.toHaveBeenCalled();
  });

  it("ignores mouse pointerdown events to allow desktop text selection", () => {
    const onReply = vi.fn();
    const { result } = renderHook(() => useSwipeToReply({ onReply, threshold: 30 }));

    act(() => {
      result.current.pointerHandlers.onPointerDown({
        clientX: 200,
        clientY: 100,
        button: 0,
        pointerType: "mouse",
        pointerId: 1,
      } as unknown as React.PointerEvent);
    });

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 50,
          clientY: 100,
          pointerId: 1,
        }),
      );
    });

    expect(result.current.isSwiping).toBe(false);
    expect(result.current.offset).toBe(0);

    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointerup", {
          pointerId: 1,
        }),
      );
    });

    expect(onReply).not.toHaveBeenCalled();
  });
});

