import { describe, it, expect } from 'vitest';
import reducer, {
  addMessage,
  prependMessages,
  setMessages,
  upsertMessage,
} from '../chatsSlice';

const message = (id: string, minute: number) => ({
  id,
  chatId: 'chat-1',
  senderId: 'user-1',
  text: id,
  createdAt: new Date(Date.UTC(2026, 10, 1, 10, minute)).toISOString(),
});

const ids = (state: ReturnType<typeof reducer>) =>
  state.messagesByChatId['chat-1']!.map((m) => m.id);

const withNewestPage = (olderCursor: string | null) =>
  reducer(
    undefined,
    setMessages({
      chatId: 'chat-1',
      messages: [message('m3', 3), message('m4', 4)],
      olderCursor,
    }),
  );

describe('chatsSlice history pages', () => {
  it('stores the newest page with its older cursor', () => {
    const state = withNewestPage('cursor-1');

    expect(ids(state)).toEqual(['m3', 'm4']);
    expect(state.olderCursorByChatId['chat-1']).toBe('cursor-1');
    expect(state.loadingStates['chat-1']).toBe(false);
  });

  it('prepends an older page and skips messages already loaded', () => {
    const state = reducer(
      withNewestPage('cursor-1'),
      prependMessages({
        chatId: 'chat-1',
        messages: [message('m1', 1), message('m2', 2), message('m3', 3)],
        olderCursor: null,
      }),
    );

    expect(ids(state)).toEqual(['m1', 'm2', 'm3', 'm4']);
    expect(state.olderCursorByChatId['chat-1']).toBeNull();
  });

  it('keeps messages that arrived by socket while an older page loaded', () => {
    let state = withNewestPage('cursor-1');
    state = reducer(
      state,
      addMessage({ chatId: 'chat-1', message: message('m5', 5) }),
    );
    state = reducer(
      state,
      prependMessages({
        chatId: 'chat-1',
        messages: [message('m2', 2)],
        olderCursor: 'cursor-2',
      }),
    );

    expect(ids(state)).toEqual(['m2', 'm3', 'm4', 'm5']);
  });

  it('ignores an update for a message older than the loaded pages', () => {
    const state = reducer(
      withNewestPage('cursor-1'),
      upsertMessage({ chatId: 'chat-1', message: message('m1', 1) }),
    );

    expect(ids(state)).toEqual(['m3', 'm4']);
  });

  it('adds an unknown message once the whole history is loaded', () => {
    const state = reducer(
      withNewestPage(null),
      upsertMessage({ chatId: 'chat-1', message: message('m5', 5) }),
    );

    expect(ids(state)).toEqual(['m3', 'm4', 'm5']);
  });
});
