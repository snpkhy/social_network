/**
 * Emoji detection utilities for chat messages.
 *
 * Uses Unicode property escapes to correctly handle:
 * - Basic emoji (😊, 🎉)
 * - ZWJ sequences (👨‍👩‍👧‍👦)
 * - Skin-tone modifiers (👋🏽)
 * - Flag sequences (🇺🇦)
 * - Keycap sequences (1️⃣)
 * - Variation selectors (❤️)
 */

/**
 * Matches a single visual emoji glyph, including:
 * - Emoji with presentation selectors and optional modifiers/ZWJ chains
 * - Regional indicator flag pairs (🇺🇦)
 * - Keycap sequences (e.g. 3️⃣)
 *
 * This is intentionally broad to avoid false negatives on newer emoji.
 */
// ZWJ / VS16 in the character classes are meant as single code points.
/* eslint-disable no-misleading-character-class */
const EMOJI_REGEX =
  /\p{RI}\p{RI}|\p{Emoji}(?:\p{Emoji_Modifier}|\uFE0F\u20E3?|[\u200D\uFE0F](?:\p{Emoji}|\p{Emoji_Component}))*(?:\u200D(?:\p{Emoji}(?:\p{Emoji_Modifier}|\uFE0F\u20E3?|[\u200D\uFE0F](?:\p{Emoji}|\p{Emoji_Component}))*))*|[\u200D\uFE0F]/gu;

/**
 * Regex that matches a string consisting entirely of emoji characters
 * (separated by optional whitespace). Numbers like 0-9 are excluded because
 * they technically have \p{Emoji} but shouldn't count as emoji-only.
 */
const DIGIT_CHARS = /[0-9#*]/;

/**
 * Checks whether a message contains only emoji characters (with optional
 * whitespace between them). Returns `false` for empty/whitespace-only strings
 * and strings containing any non-emoji text.
 */
export function isEmojiOnlyMessage(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  // Strip all matched emoji sequences, then check if only whitespace remains
  const withoutEmoji = trimmed.replace(EMOJI_REGEX, "");
  const onlyWhitespaceLeft = /^\s*$/.test(withoutEmoji);

  if (!onlyWhitespaceLeft) return false;

  // Guard against bare digit characters (0-9, #, *) being treated as emoji.
  // These have \p{Emoji} but aren't visually emoji without a variation selector.
  if (DIGIT_CHARS.test(trimmed.replace(EMOJI_REGEX, () => ""))) return false;

  // Also reject if all "emoji" are actually bare ASCII digits/symbols
  // (the regex above can match single digits as \p{Emoji})
  const matches = trimmed.match(EMOJI_REGEX);
  if (!matches) return false;

  // At least one match must contain a character outside ASCII 0x00-0x7F
  // or be a genuine presentation emoji (has \uFE0F or is > U+00FF).
  const hasRealEmoji = matches.some(
    (m) => m.length > 1 || m.charCodeAt(0) > 0xff,
  );
  return hasRealEmoji;
}

/**
 * Counts the number of visual emoji glyphs in a string.
 * A ZWJ family like 👨‍👩‍👧‍👦 counts as 1.
 * Only meaningful when called on strings where `isEmojiOnlyMessage` is true.
 */
export function countEmojis(text: string): number {
  const matches = text.match(EMOJI_REGEX);
  if (!matches) return 0;

  // Filter out lone ZWJ / variation selectors that leaked as separate matches
  return matches.filter(
    (m) =>
      m !== "\u200D" &&
      m !== "\uFE0F" &&
      (m.length > 1 || m.charCodeAt(0) > 0xff),
  ).length;
}

/**
 * Returns a Tailwind font-size class based on emoji count, mimicking Telegram:
 * - 1–3 emojis: very large  (~3×)
 * - 4–6 emojis: large       (~2.25×)
 * - 7+  emojis: medium-large (~1.5×, capped to avoid overflow)
 */
export function emojiSizeClass(count: number): string {
  if (count <= 3) return "text-5xl leading-tight";
  if (count <= 6) return "text-4xl leading-snug";
  return "text-2xl leading-snug";
}
