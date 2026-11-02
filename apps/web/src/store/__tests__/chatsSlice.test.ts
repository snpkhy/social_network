import { describe, it, expect } from 'vitest';
import reducer, {
  addMessage,
  appendNewerMessages,
  prependMessages,
  resetMessageHistory,
  setMessageWindow,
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

  it('keeps messages that arrived while the first page was loading', () => {
    let state = reducer(
      undefined,
      addMessage({
        chatId: 'chat-1',
        message: { ...message('temp-1', 6), senderId: 'user-1' },
      }),
    );
    state = reducer(
      state,
      addMessage({ chatId: 'chat-1', message: message('m5', 5) }),
    );
    state = reducer(
      state,
      setMessages({
        chatId: 'chat-1',
        messages: [message('m4', 4), message('m5', 5)],
        olderCursor: 'cursor-1',
      }),
    );

    expect(ids(state)).toEqual(['m4', 'm5', 'temp-1']);
  });

  it('drops the optimistic copy when the server message is already loaded', () => {
    let state = reducer(
      undefined,
      addMessage({ chatId: 'chat-1', message: message('temp-1', 6) }),
    );
    state = reducer(
      state,
      setMessages({
        chatId: 'chat-1',
        messages: [message('m6', 6)],
        olderCursor: null,
      }),
    );
    state = reducer(
      state,
      addMessage({
        chatId: 'chat-1',
        message: { ...message('m6', 6), tempId: 'temp-1' },
      }),
    );

    expect(ids(state)).toEqual(['m6']);
  });

  it('breaks createdAt ties by id when deciding what is older than the loaded pages', () => {
    const state = reducer(
      withNewestPage('cursor-1'),
      upsertMessage({
        chatId: 'chat-1',
        message: { ...message('m2', 3) },
      }),
    );

    expect(ids(state)).toEqual(['m3', 'm4']);
  });
});

describe('chatsSlice window around a message', () => {
  const withWindow = () =>
    reducer(
      withNewestPage('cursor-1'),
      setMessageWindow({
        chatId: 'chat-1',
        messages: [message('w1', 1), message('w2', 2)],
        olderCursor: 'older-1',
        newerCursor: 'newer-1',
      }),
    );

  it('replaces the loaded pages with the window and both cursors', () => {
    const state = withWindow();

    expect(ids(state)).toEqual(['w1', 'w2']);
    expect(state.olderCursorByChatId['chat-1']).toBe('older-1');
    expect(state.newerCursorByChatId['chat-1']).toBe('newer-1');
    expect(state.loadingStates['chat-1']).toBe(false);
  });

  it('appends a newer page, skips known ids and stores the next newer cursor', () => {
    const state = reducer(
      withWindow(),
      appendNewerMessages({
        chatId: 'chat-1',
        messages: [message('w2', 2), message('w3', 3)],
        newerCursor: null,
      }),
    );

    expect(ids(state)).toEqual(['w1', 'w2', 'w3']);
    expect(state.newerCursorByChatId['chat-1']).toBeNull();
  });

  it('keeps live messages past the unloaded newer pages out of the list', () => {
    let state = reducer(
      withWindow(),
      addMessage({ chatId: 'chat-1', message: message('live', 9) }),
    );
    state = reducer(
      state,
      upsertMessage({ chatId: 'chat-1', message: message('edited', 8) }),
    );

    expect(ids(state)).toEqual(['w1', 'w2']);
  });

  it('adds live messages the last newer page missed once the window reaches the newest', () => {
    // Остання сторінка запитана до того, як прийшло живе повідомлення.
    let state = reducer(
      withWindow(),
      addMessage({ chatId: 'chat-1', message: message('live', 9) }),
    );
    state = reducer(
      state,
      upsertMessage({
        chatId: 'chat-1',
        message: { ...message('live', 9), text: 'edited live' },
      }),
    );
    state = reducer(
      state,
      appendNewerMessages({
        chatId: 'chat-1',
        messages: [message('w3', 3)],
        newerCursor: null,
      }),
    );

    expect(ids(state)).toEqual(['w1', 'w2', 'w3', 'live']);
    expect(state.messagesByChatId['chat-1']![3].text).toBe('edited live');
    expect(state.newerArrivalsByChatId['chat-1']).toBeUndefined();
  });

  it('does not duplicate a live message that the last newer page already has', () => {
    let state = reducer(
      withWindow(),
      addMessage({ chatId: 'chat-1', message: message('live', 9) }),
    );
    state = reducer(
      state,
      appendNewerMessages({
        chatId: 'chat-1',
        messages: [message('w3', 3), message('live', 9)],
        newerCursor: null,
      }),
    );

    expect(ids(state)).toEqual(['w1', 'w2', 'w3', 'live']);
  });

  it('keeps buffering while newer pages remain', () => {
    let state = reducer(
      withWindow(),
      addMessage({ chatId: 'chat-1', message: message('live', 9) }),
    );
    state = reducer(
      state,
      appendNewerMessages({
        chatId: 'chat-1',
        messages: [message('w3', 3)],
        newerCursor: 'newer-2',
      }),
    );

    expect(ids(state)).toEqual(['w1', 'w2', 'w3']);
    expect(state.newerArrivalsByChatId['chat-1']).toHaveLength(1);
  });

  it('still updates messages inside the window', () => {
    const state = reducer(
      withWindow(),
      upsertMessage({
        chatId: 'chat-1',
        message: { ...message('w2', 2), text: 'edited' },
      }),
    );

    expect(state.messagesByChatId['chat-1']![1].text).toBe('edited');
  });

  it('accepts live messages again once the newest page is loaded', () => {
    const state = reducer(
      withNewestPage('cursor-1'),
      addMessage({ chatId: 'chat-1', message: message('live', 9) }),
    );

    expect(state.newerCursorByChatId['chat-1']).toBeNull();
    expect(ids(state)).toEqual(['m3', 'm4', 'live']);
  });

  it('forgets every page and cursor on reset so the newest page reloads', () => {
    const state = reducer(
      withWindow(),
      resetMessageHistory({ chatId: 'chat-1' }),
    );

    expect(state.messagesByChatId['chat-1']).toBeUndefined();
    expect(state.olderCursorByChatId['chat-1']).toBeUndefined();
    expect(state.newerCursorByChatId['chat-1']).toBeUndefined();
  });
});
