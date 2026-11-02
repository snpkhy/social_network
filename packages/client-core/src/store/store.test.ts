import { describe, expect, it } from "vitest";

import type { Message, PinnedMessage } from "../types/chat";
import {
  addMessage,
  removeMessage,
  setMessages,
  setReplyToMessage,
  updateMessageReactions,
} from "./chatsSlice";
import {
  cycleNextPinned,
  setActiveIndex,
  setPinnedMessages,
} from "./pinnedSlice";
import {
  clearSelection,
  enterSelectMode,
  toggleSelected,
} from "./selectionSlice";
import { setActiveSection } from "./settingsSlice";
import { collapseSidebar, hydrateSidebar } from "./sidebarSlice";
import { makeStore } from "./store";

const message = (id: string, fields: Partial<Message> = {}): Message => ({
  id,
  chatId: "chat-1",
  senderId: "user-1",
  createdAt: "2026-11-01T10:00:00.000Z",
  ...fields,
});

const pin = (id: string): PinnedMessage => ({
  id,
  chatId: "chat-1",
  messageId: `m-${id}`,
  pinnedBy: "user-1",
  pinnedAt: "2026-11-01T10:00:00.000Z",
  message: message(`m-${id}`),
});

describe("makeStore", () => {
  it("creates independent stores with every slice", () => {
    const first = makeStore();
    const second = makeStore();

    first.dispatch(setActiveSection("privacy"));

    expect(Object.keys(first.getState()).sort()).toEqual([
      "chats",
      "pinned",
      "selection",
      "settings",
      "sidebar",
    ]);
    expect(first.getState().settings.activeSection).toBe("privacy");
    expect(second.getState().settings.activeSection).toBe("profile");
  });
});

describe("chatsSlice messages", () => {
  it("replaces the optimistic message named by tempId", () => {
    const store = makeStore();
    store.dispatch(
      addMessage({
        chatId: "chat-1",
        message: message("temp-1", { text: "hi" }),
      }),
    );
    store.dispatch(
      addMessage({
        chatId: "chat-1",
        message: { ...message("m-1", { text: "hi" }), tempId: "temp-1" },
      }),
    );
    // The same message again (chat room + user room) is ignored.
    store.dispatch(
      addMessage({ chatId: "chat-1", message: message("m-1", { text: "hi" }) }),
    );

    expect(
      store.getState().chats.messagesByChatId["chat-1"]!.map((m) => m.id),
    ).toEqual(["m-1"]);
  });

  it("updates reactions, removes messages and ignores unknown chats", () => {
    const store = makeStore();
    store.dispatch(
      setMessages({
        chatId: "chat-1",
        messages: [message("m-1"), message("m-2")],
      }),
    );
    const reaction = {
      id: "r-1",
      messageId: "m-1",
      userId: "user-2",
      emoji: "👍",
      createdAt: "2026-11-01T10:01:00.000Z",
    };

    store.dispatch(
      updateMessageReactions({
        chatId: "chat-1",
        messageId: "m-1",
        reactions: [reaction],
      }),
    );
    store.dispatch(removeMessage({ chatId: "chat-1", messageId: "m-2" }));
    store.dispatch(removeMessage({ chatId: "chat-2", messageId: "m-1" }));
    store.dispatch(
      setReplyToMessage({ chatId: "chat-1", message: message("m-1") }),
    );

    const { chats } = store.getState();
    expect(chats.messagesByChatId["chat-1"]).toEqual([
      { ...message("m-1"), reactions: [reaction] },
    ]);
    expect(chats.messagesByChatId["chat-2"]).toBeUndefined();
    expect(chats.replyToByChatId["chat-1"]?.id).toBe("m-1");
  });
});

describe("pinnedSlice", () => {
  it("cycles through pins and resets an index that went out of range", () => {
    const store = makeStore();
    store.dispatch(cycleNextPinned({ chatId: "chat-1" }));
    expect(
      store.getState().pinned.activeIndexByChatId["chat-1"],
    ).toBeUndefined();

    store.dispatch(
      setPinnedMessages({
        chatId: "chat-1",
        pinnedMessages: [pin("1"), pin("2")],
      }),
    );
    store.dispatch(cycleNextPinned({ chatId: "chat-1" }));
    expect(store.getState().pinned.activeIndexByChatId["chat-1"]).toBe(1);
    store.dispatch(cycleNextPinned({ chatId: "chat-1" }));
    expect(store.getState().pinned.activeIndexByChatId["chat-1"]).toBe(0);

    store.dispatch(setActiveIndex({ chatId: "chat-1", index: 1 }));
    store.dispatch(
      setPinnedMessages({ chatId: "chat-1", pinnedMessages: [pin("1")] }),
    );
    expect(store.getState().pinned.activeIndexByChatId["chat-1"]).toBe(0);
  });
});

describe("selectionSlice", () => {
  it("pre-selects the first message and toggles the rest", () => {
    const store = makeStore();
    store.dispatch(enterSelectMode("m-1"));
    store.dispatch(toggleSelected("m-2"));
    store.dispatch(toggleSelected("m-1"));
    expect(store.getState().selection).toEqual({
      isSelecting: true,
      selectedIds: ["m-2"],
    });

    store.dispatch(clearSelection());
    expect(store.getState().selection).toEqual({
      isSelecting: false,
      selectedIds: [],
    });
  });

  it("keeps the selection when entering with an already selected message", () => {
    const store = makeStore();
    store.dispatch(enterSelectMode("m-1"));
    store.dispatch(toggleSelected("m-2"));
    store.dispatch(enterSelectMode("m-2"));
    expect(store.getState().selection.selectedIds).toEqual(["m-1", "m-2"]);
  });
});

describe("sidebarSlice", () => {
  it("restores the saved state instantly and animates later changes", () => {
    const store = makeStore();
    store.dispatch(hydrateSidebar(true));
    expect(store.getState().sidebar).toEqual({
      isCollapsed: true,
      isInstant: true,
    });

    store.dispatch(collapseSidebar());
    expect(store.getState().sidebar.isInstant).toBe(false);
  });
});
