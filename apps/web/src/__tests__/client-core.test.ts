import { describe, expect, it } from 'vitest';

import { makeStore } from '@repo/client-core';

// Resolves the shared package through its package.json `exports`, like Next.js does.
describe('@repo/client-core in web', () => {
  it('builds the store from the shared slices', () => {
    expect(Object.keys(makeStore().getState()).sort()).toEqual([
      'chats',
      'pinned',
      'selection',
      'settings',
      'sidebar',
    ]);
  });
});
