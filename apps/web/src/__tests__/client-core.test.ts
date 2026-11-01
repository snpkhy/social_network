import { describe, expect, it } from 'vitest';

import { CLIENT_CORE_PACKAGE } from '@repo/client-core';

// Resolves the shared package through its package.json `exports`, like Next.js does.
describe('@repo/client-core in web', () => {
  it('resolves the shared package', () => {
    expect(CLIENT_CORE_PACKAGE).toBe('@repo/client-core');
  });
});
