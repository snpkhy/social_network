import { API_URL } from "./apiUrl";

const UPLOADS_PREFIX = "/uploads/";

/**
 * Turns an upload URL from the API (`avatarUrl`, `mediaUrl`, `voiceUrl`, `videoUrl`)
 * into one the browser can load. The API stores uploads as paths relative to
 * itself (`/uploads/...`), so every client resolves them against its own API URL.
 * Anything else is returned unchanged: absolute URLs written before the
 * relative-path migration, external avatars and local `blob:` previews.
 */
export function resolveUploadUrl(url: string): string {
  return url.startsWith(UPLOADS_PREFIX) ? `${API_URL}${url}` : url;
}
