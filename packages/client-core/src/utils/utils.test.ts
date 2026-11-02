import { afterEach, describe, expect, it, vi } from "vitest";

import { AVATAR_COLORS, getAvatarColorClass } from "./avatarColors";
import { formatDuration } from "./duration";
import { countEmojis, emojiSizeClass, isEmojiOnlyMessage } from "./emoji";
import { formatLastSeen } from "./lastSeen";
import { formatTime, getReplyPreviewText } from "./messageUtils";
import { initialsFromUsername } from "./userDisplay";

const reply = (fields: Record<string, unknown>) => ({
  id: "m-1",
  senderId: "u-1",
  createdAt: "2026-11-01T10:00:00.000Z",
  ...fields,
});

describe("getReplyPreviewText", () => {
  it("falls back to a generic label without a target", () => {
    expect(getReplyPreviewText(null)).toBe("Повідомлення");
  });

  it("names the media kind, with the caption only when asked", () => {
    expect(getReplyPreviewText(reply({ videoUrl: "/v.bin", text: "hi" }))).toBe(
      "📹 Відеоповідомлення",
    );
    expect(
      getReplyPreviewText(reply({ voiceUrl: "/a.bin", text: " hi " }), {
        includeCaption: true,
      }),
    ).toBe("🎤 hi");
    expect(getReplyPreviewText(reply({ mediaUrl: "/p.JPG?x=1" }))).toBe(
      "🖼️ Зображення",
    );
    expect(getReplyPreviewText(reply({ mediaUrl: "/doc.pdf" }))).toBe(
      "📎 Файл",
    );
  });

  it("tells a still-encrypted message from an empty one", () => {
    expect(getReplyPreviewText(reply({ text: "hello" }))).toBe("hello");
    expect(getReplyPreviewText(reply({ encryptedPayload: "abc" }))).toBe(
      "[Зашифроване повідомлення]",
    );
    expect(getReplyPreviewText(reply({ encryptedPayload: null }))).toBe(
      "Повідомлення",
    );
  });
});

describe("formatTime", () => {
  it("prints hours and minutes", () => {
    expect(formatTime("2026-11-01T10:05:00.000Z")).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe("formatLastSeen", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null for missing or invalid input", () => {
    expect(formatLastSeen(null)).toBeNull();
    expect(formatLastSeen(undefined)).toBeNull();
    expect(formatLastSeen("not a date")).toBeNull();
  });

  it("picks the unit by age", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-10T12:00:00.000Z"));

    expect(formatLastSeen("2026-11-10T11:59:30.000Z")).toBe("був(-ла) щойно");
    expect(formatLastSeen("2026-11-10T11:55:00.000Z")).toBe(
      "був(-ла) 5 хв тому",
    );
    expect(formatLastSeen("2026-11-10T09:00:00.000Z")).toBe(
      "був(-ла) 3 год тому",
    );
    expect(formatLastSeen("2026-11-08T12:00:00.000Z")).toBe(
      "був(-ла) 2 д тому",
    );
    expect(formatLastSeen("2026-10-01T12:00:00.000Z")).toMatch(
      /^був\(-ла\) 01\.10$/,
    );
    // Clock skew: a timestamp from the future is "just now", never negative.
    expect(formatLastSeen("2026-11-10T12:05:00.000Z")).toBe("був(-ла) щойно");
  });
});

describe("formatDuration", () => {
  it("pads minutes and seconds", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(75)).toBe("01:15");
    expect(formatDuration(3600)).toBe("60:00");
  });
});

describe("emoji", () => {
  it("detects emoji-only messages", () => {
    expect(isEmojiOnlyMessage("😊")).toBe(true);
    expect(isEmojiOnlyMessage(" 👍🏽 🇺🇦 ")).toBe(true);
    expect(isEmojiOnlyMessage("❤️")).toBe(true);
    expect(isEmojiOnlyMessage("hi 😊")).toBe(false);
    expect(isEmojiOnlyMessage("123")).toBe(false);
    expect(isEmojiOnlyMessage("   ")).toBe(false);
  });

  it("counts a ZWJ sequence as one glyph", () => {
    expect(countEmojis("👨‍👩‍👧‍👦")).toBe(1);
    expect(countEmojis("😊😊😊")).toBe(3);
    expect(countEmojis("abc")).toBe(0);
  });

  it("shrinks the size as the count grows", () => {
    expect(emojiSizeClass(3)).toBe("text-5xl leading-tight");
    expect(emojiSizeClass(4)).toBe("text-4xl leading-snug");
    expect(emojiSizeClass(7)).toBe("text-2xl leading-snug");
  });
});

describe("user display", () => {
  it("builds initials", () => {
    expect(initialsFromUsername("vitalii")).toBe("VI");
    expect(initialsFromUsername(" a ")).toBe("A");
    expect(initialsFromUsername("")).toBe("?");
    expect(initialsFromUsername(null)).toBe("?");
  });

  it("picks a stable avatar color, also for an empty name", () => {
    expect(getAvatarColorClass("Anna")).toBe(getAvatarColorClass("Alex"));
    expect(AVATAR_COLORS).toContain(getAvatarColorClass("Борис"));
    expect(getAvatarColorClass("")).toBe(AVATAR_COLORS[0]);
  });
});
