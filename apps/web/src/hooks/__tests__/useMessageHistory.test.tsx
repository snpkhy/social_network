import { act, renderHook, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import chatsReducer from "@/store/chatsSlice";
import type { Chat, Message, MessagePage } from "@/types/chat";

vi.mock("@/lib/e2ee", () => ({
  getCachedChat: () => undefined,
  primeChatEncryption: vi.fn(),
}));

// Розшифрування тут не перевіряємо: повідомлення проходять як є.
vi.mock("@/lib/messageDecryption", () => ({
  decryptMessageWithReplyPreview: async (_chat: Chat, message: Message) =>
    message,
}));

const api = vi.hoisted(() => ({ getMessages: vi.fn() }));
vi.mock("@/lib/api", () => ({ api }));

import { useMessageHistory } from "../useMessageHistory";

const chat = { id: "chat-1", members: [] } as unknown as Chat;
const otherChat = { id: "chat-2", members: [] } as unknown as Chat;

const message = (id: string, minute: number) =>
  ({
    id,
    chatId: "chat-1",
    senderId: "user-1",
    createdAt: new Date(Date.UTC(2026, 10, 1, 10, minute)).toISOString(),
  }) as Message;

// Сторінки API — від найновіших до старіших.
const page = (
  items: Message[],
  nextCursor: string | null,
  prevCursor: string | null,
): MessagePage => ({ items: [...items].reverse(), nextCursor, prevCursor });

function renderHistory() {
  const store = configureStore({ reducer: { chats: chatsReducer } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  // ChatView не перемонтовується між чатами — той самий екземпляр хука.
  const hook = renderHook(
    ({ current }: { current: Chat }) => useMessageHistory(current, "user-1"),
    { wrapper, initialProps: { current: chat } },
  );
  const ids = (chatId = "chat-1") =>
    (store.getState().chats.messagesByChatId[chatId] ?? []).map(
      (m: Message) => m.id,
    );
  return { ...hook, ids, store };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("useMessageHistory — jumps outside the loaded pages", () => {
  beforeEach(() => {
    api.getMessages.mockReset();
    api.getMessages.mockImplementation(
      async (_chatId: string, params: Record<string, string> = {}) => {
        if (params.around) {
          return page([message("w1", 1), message("w2", 2)], "older", "newer");
        }
        if (params.after) {
          return page([message("w3", 3)], "w3-cursor", null);
        }
        return page([message("n8", 8), message("n9", 9)], "cursor-1", null);
      },
    );
  });

  it("does not request anything for a message that is already loaded", async () => {
    const { result, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));

    let found = false;
    await act(async () => {
      found = await result.current.jumpToMessage("n8");
    });

    expect(found).toBe(true);
    expect(api.getMessages).toHaveBeenCalledTimes(1);
  });

  it("loads the window around an unloaded message and pages newer from it", async () => {
    const { result, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));

    let found = false;
    let idsWhenShown: string[] = [];
    await act(async () => {
      found = await result.current.jumpToMessage("w1", () => {
        idsWhenShown = ids();
      });
    });

    expect(found).toBe(true);
    expect(api.getMessages).toHaveBeenLastCalledWith("chat-1", {
      around: "w1",
    });
    expect(ids()).toEqual(["w1", "w2"]);
    // Підсвітка ставиться вже після заміни списку, в тому самому такті.
    expect(idsWhenShown).toEqual(["w1", "w2"]);
    expect(result.current.hasNewerMessages).toBe(true);
    expect(result.current.hasOlderMessages).toBe(true);

    act(() => {
      result.current.loadNewerMessages();
    });
    await waitFor(() => expect(ids()).toEqual(["w1", "w2", "w3"]));
    expect(api.getMessages).toHaveBeenLastCalledWith("chat-1", {
      after: "newer",
    });
    expect(result.current.hasNewerMessages).toBe(false);
  });

  it("goes back to the newest page from the window", async () => {
    const { result, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));
    await act(async () => {
      await result.current.jumpToMessage("w1");
    });

    act(() => {
      result.current.jumpToLatest();
    });

    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));
    expect(result.current.hasNewerMessages).toBe(false);
  });

  it("keeps the list when the message cannot be loaded", async () => {
    const { result, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));
    api.getMessages.mockRejectedValueOnce(new Error("404"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    let found = true;
    await act(async () => {
      found = await result.current.jumpToMessage("gone");
    });

    expect(found).toBe(false);
    expect(ids()).toEqual(["n8", "n9"]);
    consoleError.mockRestore();
  });

  it("drops an older page that was loading when the window replaced the list", async () => {
    const { result, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));

    let resolveOlder: (value: MessagePage) => void = () => undefined;
    api.getMessages.mockImplementationOnce(
      () =>
        new Promise<MessagePage>((resolve) => {
          resolveOlder = resolve;
        }),
    );
    act(() => {
      result.current.loadOlderMessages();
    });
    await act(async () => {
      await result.current.jumpToMessage("w1");
    });
    await act(async () => {
      resolveOlder(page([message("n7", 7)], null, "n7-cursor"));
    });

    expect(ids()).toEqual(["w1", "w2"]);
  });

  it("does not strand another chat's first page when a jump finishes after switching", async () => {
    const { result, rerender, ids, store } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));

    const around = deferred<MessagePage>();
    const chat2Page = deferred<MessagePage>();
    api.getMessages.mockImplementation(
      (chatId: string, params: Record<string, string> = {}) =>
        params.around ? around.promise : chatId === "chat-2" ? chat2Page.promise : Promise.reject(new Error("unexpected")),
    );

    const onShown = vi.fn();
    let jump: Promise<boolean> = Promise.resolve(false);
    act(() => {
      jump = result.current.jumpToMessage("w1", onShown);
    });
    rerender({ current: otherChat });
    await act(async () => {
      around.resolve(page([message("w1", 1)], "older", "newer"));
      await jump;
    });
    await act(async () => {
      chat2Page.resolve(page([message("c2", 5)], null, null));
    });

    await waitFor(() => expect(ids("chat-2")).toEqual(["c2"]));
    expect(store.getState().chats.loadingStates["chat-2"]).toBe(false);
    // Вікно чату 1 не застосовано й не підсвічено в чужому чаті.
    expect(onShown).not.toHaveBeenCalled();
    expect(ids("chat-1")).toEqual(["n8", "n9"]);
  });

  it("cancels a pending jump when the user sends, so the sent message stays visible", async () => {
    const { result, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));

    const around = deferred<MessagePage>();
    api.getMessages.mockImplementationOnce(() => around.promise);

    let jump: Promise<boolean> = Promise.resolve(true);
    act(() => {
      jump = result.current.jumpToMessage("w1");
    });
    act(() => {
      result.current.jumpToLatest();
    });
    let found = true;
    await act(async () => {
      around.resolve(page([message("w1", 1)], "older", "newer"));
      found = await jump;
    });

    expect(found).toBe(false);
    expect(ids()).toEqual(["n8", "n9"]);
    expect(result.current.hasNewerMessages).toBe(false);
  });

  it("drops the window when the chat is closed, so it reopens at the newest page", async () => {
    const { result, rerender, ids } = renderHistory();
    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));
    await act(async () => {
      await result.current.jumpToMessage("w1");
    });
    expect(ids()).toEqual(["w1", "w2"]);

    rerender({ current: otherChat });
    await waitFor(() => expect(ids("chat-2")).toEqual(["n8", "n9"]));
    rerender({ current: chat });

    await waitFor(() => expect(ids()).toEqual(["n8", "n9"]));
    expect(result.current.hasNewerMessages).toBe(false);
  });
});
