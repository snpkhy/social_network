/**
 * Formats for voice and round-video notes recorded with MediaRecorder.
 *
 * Notes are end-to-end encrypted, so the server can never transcode them:
 * whatever the browser records is what every other device has to play.
 * iOS (AVFoundation) plays only MP4, so MP4 comes first and WebM / Ogg are
 * fallbacks for browsers that cannot record MP4 (Firefox, older Chrome).
 */

export type RecordingKind = "voice" | "video";

/** Most preferred first: AAC in MP4, then whatever MP4 the browser picks, then WebM / Ogg. */
export const VOICE_MIME_CANDIDATES = [
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
] as const;

/** Most preferred first: H.264 + AAC in MP4, then whatever MP4 the browser picks, then WebM. */
export const VIDEO_MIME_CANDIDATES = [
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
] as const;

type IsTypeSupported = (mimeType: string) => boolean;

function defaultIsTypeSupported(): IsTypeSupported | undefined {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return undefined;
  }
  return (mimeType) => MediaRecorder.isTypeSupported(mimeType);
}

/**
 * Returns the first candidate the browser can record, or `undefined` when it
 * supports none of them (or can't tell) — then MediaRecorder should be created
 * without a mimeType and the browser picks its own default.
 */
export function pickRecordingMimeType(
  kind: RecordingKind,
  isTypeSupported: IsTypeSupported | undefined = defaultIsTypeSupported(),
): string | undefined {
  if (!isTypeSupported) return undefined;
  const candidates = kind === "voice" ? VOICE_MIME_CANDIDATES : VIDEO_MIME_CANDIDATES;
  return candidates.find((mimeType) => {
    try {
      return isTypeSupported(mimeType);
    } catch {
      return false;
    }
  });
}

/** True for MP4 recordings — Safari's MP4 recorder must not get a timeslice. */
export function isMp4MimeType(mimeType: string | undefined): boolean {
  return (mimeType ?? "").split(";")[0].trim().endsWith("/mp4");
}

/**
 * Upload filename whose extension matches what was recorded
 * (`voice.m4a`, `voice.webm`, `voice.ogg`, `video.mp4`, `video.webm`).
 */
export function recordingFileName(kind: RecordingKind, mimeType: string | undefined): string {
  const container = (mimeType ?? "").split(";")[0].trim().split("/")[1];
  if (container === "mp4") return kind === "voice" ? "voice.m4a" : "video.mp4";
  if (container === "ogg") return `${kind}.ogg`;
  return `${kind}.webm`;
}

/**
 * True when an <audio>/<video> error means this browser cannot decode the
 * note (wrong container or codec), as opposed to an aborted or network load.
 */
export function isUnsupportedMediaError(error: MediaError | null | undefined): boolean {
  if (!error) return false;
  // MEDIA_ERR_DECODE = 3, MEDIA_ERR_SRC_NOT_SUPPORTED = 4
  return error.code === 3 || error.code === 4;
}

const canPlayCache = new Map<string, boolean>();

/**
 * Asks the browser whether it can decode this container before the user taps
 * play (iOS Safari ignores `preload`, so the media `error` event comes late).
 * `undefined` when it can't be checked yet — e.g. during SSR.
 */
export function canPlayMediaType(mimeType: string): boolean | undefined {
  if (typeof document === "undefined") return undefined;
  const cached = canPlayCache.get(mimeType);
  if (cached !== undefined) return cached;
  const element = document.createElement(mimeType.startsWith("video/") ? "video" : "audio");
  const canPlay = element.canPlayType(mimeType) !== "";
  canPlayCache.set(mimeType, canPlay);
  return canPlay;
}
