/**
 * MIME-type classification utilities.
 *
 * Centralises all knowledge about file formats so that:
 * - MediaStorageService only deals with persisting bytes to disk.
 * - MediaMessagesService only deals with creating DB records.
 * - Adding a new supported format requires changing only this file (OCP).
 */

/** Maps known MIME types to their canonical file extensions. */
export const EXTENSION_BY_MIME = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/gif', '.gif'],
  ['image/webp', '.webp'],
  ['image/svg+xml', '.svg'],
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
  ['application/pdf', '.pdf'],
  ['application/zip', '.zip'],
  ['application/x-zip-compressed', '.zip'],
  ['text/plain', '.txt'],
  ['application/msword', '.doc'],
  [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.docx',
  ],
  ['application/vnd.ms-excel', '.xls'],
  [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.xlsx',
  ],
]);

/**
 * Returns true when the MIME type represents a raster or vector image.
 * Kept here rather than in a storage/persistence service because
 * it is a business-level classification, not a storage concern.
 */
export function isImageMimeType(mimeType: string): boolean {
  return mimeType.startsWith('image/');
}

/**
 * Derives a file extension from a MIME type.
 * Falls back to a sanitised subtype string when the MIME is not in the map.
 * Returns an empty string when no extension can be determined.
 */
export function getExtensionForMime(mimeType: string): string {
  const baseMimeType = mimeType.split(';')[0].trim();
  const known =
    EXTENSION_BY_MIME.get(baseMimeType) ?? EXTENSION_BY_MIME.get(mimeType);

  if (known) return known;

  // Fallback: derive from the subtype (e.g. "text/html" → ".html")
  const parts = baseMimeType.split('/');
  if (parts.length === 2 && parts[1]) {
    return `.${parts[1].replace(/[^a-z0-9]/gi, '')}`;
  }

  return '';
}
