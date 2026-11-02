// Identity store for web (today's Next.js app, Expo web later): one
// `localStorage` entry per user. The key and the JSON are frozen — Expo web is
// served from the same origin (plan §3.5) and must find the same entries.

import type {
  IdentityKeyStore,
  IdentitySlot,
  StoredIdentityRecord,
} from "./adapters";

export const WEB_IDENTITY_STORAGE_PREFIX = "social-network:e2ee:identity:v1:";

/** The part of the DOM `Storage` interface the store uses. */
export type WebIdentityStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

export function webIdentityStorageKey(userId: string) {
  return `${WEB_IDENTITY_STORAGE_PREFIX}${userId}`;
}

/**
 * `getStorage` is called on every access, so the app can check platform
 * support at that moment (and throw) instead of when the module loads.
 */
export function createWebStorageKeyStore(
  getStorage: () => WebIdentityStorage,
): IdentityKeyStore {
  return {
    async getIdentity(userId, slot) {
      assertCurrentSlot(slot);
      const raw = getStorage().getItem(webIdentityStorageKey(userId));
      if (!raw) {
        return null;
      }
      return JSON.parse(raw) as StoredIdentityRecord;
    },
    async setIdentity(userId, record, slot) {
      assertCurrentSlot(slot);
      getStorage().setItem(
        webIdentityStorageKey(userId),
        JSON.stringify(record),
      );
    },
    async deleteIdentity(userId, slot) {
      assertCurrentSlot(slot);
      getStorage().removeItem(webIdentityStorageKey(userId));
    },
  };
}

// The web key name of the legacy slot is decided with the restore flow (S5b).
function assertCurrentSlot(slot: IdentitySlot | undefined) {
  if (slot !== undefined && slot !== "current") {
    throw new Error(`Identity slot "${slot}" is not stored on web yet.`);
  }
}
