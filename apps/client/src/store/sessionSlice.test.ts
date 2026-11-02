import { describe, expect, it } from 'vitest';
import {
  selectSessionStatus,
  sessionRestored,
  signedIn,
  signedOut,
} from './sessionSlice';
import { makeStore } from './store';

describe('session slice', () => {
  it('starts as restoring', () => {
    expect(selectSessionStatus(makeStore().getState())).toBe('restoring');
  });

  it('maps the restore result to signedIn / signedOut', () => {
    const signedInStore = makeStore();
    signedInStore.dispatch(sessionRestored(true));
    expect(selectSessionStatus(signedInStore.getState())).toBe('signedIn');

    const signedOutStore = makeStore();
    signedOutStore.dispatch(sessionRestored(false));
    expect(selectSessionStatus(signedOutStore.getState())).toBe('signedOut');
  });

  it('ignores a late restore result after the status is known', () => {
    const store = makeStore();
    store.dispatch(sessionRestored(true));
    store.dispatch(signedOut());
    store.dispatch(sessionRestored(true));
    expect(selectSessionStatus(store.getState())).toBe('signedOut');
  });

  it('switches on sign-in and sign-out', () => {
    const store = makeStore();
    store.dispatch(signedIn());
    expect(selectSessionStatus(store.getState())).toBe('signedIn');
    store.dispatch(signedOut());
    expect(selectSessionStatus(store.getState())).toBe('signedOut');
  });
});
