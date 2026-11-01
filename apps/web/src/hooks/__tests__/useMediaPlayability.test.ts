import type { SyntheticEvent } from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { useMediaPlayability } from "../useMediaPlayability";

const errorEvent = (code: number) =>
  ({ currentTarget: { error: { code } } }) as unknown as SyntheticEvent<HTMLMediaElement>;

describe("useMediaPlayability", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is playable while nothing is known", () => {
    const { result } = renderHook(() => useMediaPlayability("blob:a", null));
    expect(result.current.cannotPlay).toBe(false);
  });

  it("is never 'cannot play' without a media URL", () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("");
    const { result } = renderHook(() => useMediaPlayability(null, "audio/x-s9-none"));
    expect(result.current.cannotPlay).toBe(false);
  });

  it("knows up front when canPlayType rejects the sniffed container", () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("");
    const { result } = renderHook(() => useMediaPlayability("blob:a", "video/x-s9-unplayable"));
    expect(result.current.cannotPlay).toBe(true);
  });

  it("stays playable when canPlayType accepts the container", () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("maybe");
    const { result } = renderHook(() => useMediaPlayability("blob:a", "audio/x-s9-playable"));
    expect(result.current.cannotPlay).toBe(false);
  });

  it("flips on a decode / unsupported-source error, not on a network error", () => {
    const { result } = renderHook(() => useMediaPlayability("blob:a", null));

    act(() => result.current.handleMediaError(errorEvent(2)));
    expect(result.current.cannotPlay).toBe(false);

    act(() => result.current.handleMediaError(errorEvent(4)));
    expect(result.current.cannotPlay).toBe(true);
  });

  it("resets when the media URL changes", () => {
    const { result, rerender } = renderHook(({ url }) => useMediaPlayability(url, null), {
      initialProps: { url: "blob:a" },
    });
    act(() => result.current.handleMediaError(errorEvent(3)));
    expect(result.current.cannotPlay).toBe(true);

    rerender({ url: "blob:b" });
    expect(result.current.cannotPlay).toBe(false);
  });

  it("flips when play() rejects with NotSupportedError", async () => {
    const media = {
      play: vi.fn().mockRejectedValue(new DOMException("no source", "NotSupportedError")),
    } as unknown as HTMLMediaElement;
    const { result } = renderHook(() => useMediaPlayability("blob:a", null));

    act(() => result.current.play(media));
    await waitFor(() => expect(result.current.cannotPlay).toBe(true));
  });

  it("only logs other play() failures (e.g. autoplay policy)", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const media = {
      play: vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError")),
    } as unknown as HTMLMediaElement;
    const { result } = renderHook(() => useMediaPlayability("blob:a", null));

    act(() => result.current.play(media));
    await waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(result.current.cannotPlay).toBe(false);
  });
});
