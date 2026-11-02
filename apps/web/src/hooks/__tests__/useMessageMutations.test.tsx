import { act, renderHook, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import chatsReducer from "@/store/chatsSlice";
import type { Chat } from "@/types/chat";

// Fake socket: records emits and lets the test fire server events.
const socket = vi.hoisted(() => {
  const handlers = new Map<string, (payload: unknown) => void>();
  return {
    handlers,
    emit: vi.fn(),
    on: vi.fn((event: string, handler: (payload: unknown) => void) => {
      handlers.set(event, handler);
    }),
    off: vi.fn((event: string) => {
      handlers.delete(event);
    }),
  };
});

vi.mock("@/hooks/useSocket", () => ({
  useSocket: () => ({ current: socket }),
}));

const e2ee = vi.hoisted(() => ({
  encryptMessagePayload: vi.fn(),
  decryptMessagePayload: vi.fn(),
  ensureChatKey: vi.fn(),
}));

vi.mock("@/lib/e2ee", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/e2ee")>()),
  ...e2ee,
}));

const api = vi.hoisted(() => ({ editMessage: vi.fn() }));
vi.mock("@/lib/api", () => ({ api }));

import { useMessageMutations } from "../useMessageMutations";

const chat = { id: "chat-1", members: [] } as Chat;

function renderMutations() {
  const store = configureStore({ reducer: { chats: chatsReducer } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const hook = renderHook(() => useMessageMutations(chat, "user-1", []), {
    wrapper,
  });
  const messages = () => store.getState().chats.messagesByChatId["chat-1"] ?? [];
  return { ...hook, messages };
}

function emittedSends() {
  return socket.emit.mock.calls.filter(([event]) => event === "sendMessage");
}

function failSend(tempId: string, code: string) {
  act(() => {
    socket.handlers.get("messageSendFailed")?.({
      chatId: "chat-1",
      tempId,
      code,
    });
  });
}

describe("useMessageMutations — stale chat key", () => {
  beforeEach(() => {
    socket.handlers.clear();
    let version = 1;
    e2ee.encryptMessagePayload.mockImplementation(
      async (
        _chat: Chat,
        _userId: string,
        text: string,
        _mediaUrl: string | undefined,
        options?: { forceRekey?: boolean },
      ) => {
        if (options?.forceRekey) version += 1;
        return {
          chat,
          keyVersion: version,
          encryptedPayload: `${text}@v${version}`,
          encryptionIv: "iv",
          encryptionVersion: 1,
        };
      },
    );
  });

  it("re-keys and resends once on chat_rekey_required, then clears on ack", async () => {
    const { result, messages } = renderMutations();

    await act(() => result.current.sendMessage("hello"));
    const [, first] = emittedSends()[0]!;
    expect(first).toMatchObject({ keyVersion: 1, encryptedPayload: "hello@v1" });

    failSend(first.tempId, "chat_rekey_required");
    await waitFor(() => expect(emittedSends()).toHaveLength(2));

    const [, second, ack] = emittedSends()[1]!;
    expect(e2ee.encryptMessagePayload).toHaveBeenLastCalledWith(
      chat,
      "user-1",
      "hello",
      undefined,
      { forceRekey: true },
    );
    expect(second).toMatchObject({
      tempId: first.tempId,
      keyVersion: 2,
      encryptedPayload: "hello@v2",
    });
    // The optimistic copy carries the new payload, so the server echo replaces it.
    expect(messages()).toEqual([
      expect.objectContaining({
        id: first.tempId,
        text: "hello",
        encryptedPayload: "hello@v2",
      }),
    ]);

    act(() => ack({ id: "message-1" }));
    // Acked: a late failure for the same tempId no longer touches the message.
    failSend(first.tempId, "send_failed");
    expect(messages()).toHaveLength(1);
    expect(result.current.sendError).toBeNull();
  });

  it("drops the optimistic message after a second chat_rekey_required", async () => {
    const { result, messages } = renderMutations();

    await act(() => result.current.sendMessage("hello"));
    const tempId = emittedSends()[0]![1].tempId;
    failSend(tempId, "chat_rekey_required");
    await waitFor(() => expect(emittedSends()).toHaveLength(2));

    failSend(tempId, "chat_rekey_required");

    expect(emittedSends()).toHaveLength(2);
    expect(messages()).toEqual([]);
    expect(result.current.sendError).not.toBeNull();
  });

  it("drops the optimistic message on send_failed without resending", async () => {
    const { result, messages } = renderMutations();

    await act(() => result.current.sendMessage("hello"));
    failSend(emittedSends()[0]![1].tempId, "send_failed");

    expect(emittedSends()).toHaveLength(1);
    expect(messages()).toEqual([]);
    expect(result.current.sendError).not.toBeNull();
  });

  it("ignores failures for messages it is not sending", async () => {
    const { result, messages } = renderMutations();

    await act(() => result.current.sendMessage("hello"));
    failSend("temp-someone-else", "chat_rekey_required");

    expect(emittedSends()).toHaveLength(1);
    expect(messages()).toHaveLength(1);
  });

  it("retries an edit once with forceRekey after a REST 409", async () => {
    api.editMessage
      .mockRejectedValueOnce(
        Object.assign(new Error("409"), {
          response: { status: 409, data: { code: "chat_rekey_required" } },
        }),
      )
      .mockResolvedValueOnce({ id: "message-1", chatId: "chat-1" });
    e2ee.decryptMessagePayload.mockImplementation(async (_c, message) => message);
    const { result } = renderMutations();

    await act(() => result.current.editMessage("message-1", "edited"));

    expect(api.editMessage).toHaveBeenCalledTimes(2);
    expect(api.editMessage).toHaveBeenLastCalledWith(
      "message-1",
      expect.objectContaining({ keyVersion: 2, encryptedPayload: "edited@v2" }),
    );
  });

  it.each(["sendVoiceMessage", "sendVideoMessage"] as const)(
    "%s drops the optimistic note when encryption fails",
    async (send) => {
      const createObjectURL = vi.fn(() => "blob:local");
      const revokeObjectURL = vi.fn();
      vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
      e2ee.ensureChatKey.mockRejectedValueOnce(new Error("member has no key"));
      const { result, messages } = renderMutations();

      await act(() => result.current[send](new Blob(["note"]), 1000));

      expect(messages()).toEqual([]);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:local");
      expect(result.current.sendError).toBe("member has no key");
      vi.unstubAllGlobals();
    },
  );
});
