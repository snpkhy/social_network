"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/chat/SideBar";
import ChatView from "@/components/chat/ChatView";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import NewChatModal from "@/components/home/NewChatModal";
import {
  decryptMessagePayload,
  ensureUserEncryptionIdentity,
  EncryptionSetupError,
  primeChatEncryption,
  updateCachedChatKeyEnvelope,
} from "@/lib/e2ee";
import type { Chat, ChatKeyEnvelope, Message } from "@/types/chat";
import { Modal } from "@/components/modal/modal_window";
import { Toast } from "@/components/modal/toast_window";

type ChatKeyUpdatePayload = {
  chatId: string;
  activeKeyVersion: number;
  myChatKey: ChatKeyEnvelope;
};

type EncryptionInitState = {
  signature: string | null;
  ready: boolean;
  error: string | null;
};

function normalizeChat(chat: Chat): Chat {
  return {
    ...chat,
    messages: chat.messages ?? [],
    unreadCount: chat.unreadCount ?? 0,
    activeKeyVersion: chat.activeKeyVersion ?? 0,
    myChatKey: chat.myChatKey ?? null,
  };
}

function getChatActivityTimestamp(chat: Chat): number {
  const timestamp = chat.messages?.[0]?.createdAt ?? chat.createdAt;
  return timestamp ? new Date(timestamp).getTime() : 0;
}

function sortChats(chats: Chat[]): Chat[] {
  return [...chats].sort(
    (left, right) =>
      getChatActivityTimestamp(right) - getChatActivityTimestamp(left),
  );
}

function mergeIncomingMessage(
  chats: Chat[],
  message: Message,
  currentUserId: string | undefined,
  selectedChatId: string | null,
): Chat[] {
  return sortChats(
    chats.map((chat) => {
      if (String(chat.id) !== String(message.chatId)) {
        return chat;
      }

      const isActiveChat = selectedChatId === String(chat.id);
      const isIncomingMessage = currentUserId
        ? message.senderId !== currentUserId
        : false;

      return {
        ...chat,
        messages: [message],
        unreadCount: isActiveChat
          ? 0
          : isIncomingMessage
            ? (chat.unreadCount ?? 0) + 1
            : (chat.unreadCount ?? 0),
      };
    }),
  );
}

function mergeChatKeyUpdate(
  chats: Chat[],
  update: ChatKeyUpdatePayload,
): Chat[] {
  return chats.map((chat) =>
    String(chat.id) === String(update.chatId)
      ? {
          ...chat,
          activeKeyVersion: update.activeKeyVersion,
          myChatKey: update.myChatKey,
        }
      : chat,
  );
}

function clearChatUnread(chats: Chat[], chatId: string): Chat[] {
  return chats.map((chat) =>
    String(chat.id) === String(chatId) ? { ...chat, unreadCount: 0 } : chat,
  );
}

async function decryptChatPreview(chat: Chat, currentUserId: string) {
  const normalizedChat = normalizeChat(chat);
  primeChatEncryption(normalizedChat);

  const lastMessage = normalizedChat.messages?.[0];
  if (!lastMessage) {
    return normalizedChat;
  }

  return {
    ...normalizedChat,
    messages: [
      await decryptMessagePayload(normalizedChat, lastMessage, currentUserId),
    ],
  };
}

async function decryptChatList(chats: Chat[], currentUserId: string) {
  const decryptedChats = await Promise.all(
    chats.map((chat) => decryptChatPreview(chat, currentUserId)),
  );

  return sortChats(decryptedChats);
}

export default function MessengerApp() {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const [encryptionInit, setEncryptionInit] = useState<EncryptionInitState>({
    signature: null,
    ready: false,
    error: null,
  });
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [showNewChat, setShowNewChat] = useState(false);
  const socketRef = useSocket();

  // Demo Modal/Toast state
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorToast, setShowErrorToast] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  const encryptionSignature =
    authLoading || !isAuthenticated || !user?.id
      ? null
      : [
          user.id,
          user.encryptionKeyFingerprint ?? "",
          user.encryptionPublicKey ?? "",
          user.encryptionPublicKeyAlgorithm ?? "",
        ].join(":");

  const markChatAsRead = useCallback((chatId: string) => {
    setChats((prevChats) => clearChatUnread(prevChats, chatId));
    void api.markChatAsRead(chatId).catch((error: unknown) => {
      console.error("Failed to mark chat as read", error);
    });
  }, []);

  useEffect(() => {
    if (!encryptionSignature || !user) {
      return;
    }

    let cancelled = false;

    void ensureUserEncryptionIdentity(user)
      .then(() => {
        if (!cancelled) {
          setEncryptionInit({
            signature: encryptionSignature,
            ready: true,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }

        console.error("Failed to initialize chat encryption", error);
        setEncryptionInit({
          signature: encryptionSignature,
          ready: false,
          error:
            error instanceof EncryptionSetupError
              ? error.message
              : "Не вдалося підготувати наскрізне шифрування для чатів.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [encryptionSignature, user]);

  const encryptionReady = Boolean(
    encryptionSignature &&
      encryptionInit.signature === encryptionSignature &&
      encryptionInit.ready,
  );

  const encryptionError =
    encryptionSignature && encryptionInit.signature === encryptionSignature
      ? encryptionInit.error
      : null;

  useEffect(() => {
    if (!encryptionReady || !user?.id) {
      return;
    }

    let isMounted = true;
    void api
      .getChats()
      .then((data: Chat[]) => decryptChatList(data, user.id))
      .then((decryptedChats) => {
        if (!isMounted) {
          return;
        }

        primeChatEncryption(decryptedChats);
        setChats(decryptedChats);
        setLoadedForUserId(user.id);
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return;
        }

        console.error("Failed to load chats", error);
        setLoadedForUserId(user.id);
      });

    return () => {
      isMounted = false;
    };
  }, [encryptionReady, user?.id]);

  const loading =
    authLoading ||
    Boolean(
      isAuthenticated &&
      user?.id &&
      !encryptionError &&
      (!encryptionReady || loadedForUserId !== user.id),
    );

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !user?.id || !encryptionReady) {
      return;
    }

    const handleGlobalNewMessage = (message: Message) => {
      void decryptMessagePayload(message.chatId, message, user.id).then(
        (decryptedMessage) => {
          setChats((prevChats) =>
            mergeIncomingMessage(
              prevChats,
              decryptedMessage,
              user.id,
              selectedChat,
            ),
          );

          if (
            decryptedMessage.senderId !== user.id &&
            selectedChat === String(decryptedMessage.chatId)
          ) {
            markChatAsRead(decryptedMessage.chatId);
          }
        },
      );
    };

    const handleUserOnline = (userId: string) => {
      setChats((prevChats) =>
        prevChats.map((chat) => {
          const hasMember = chat.members?.some(
            (member) => member.userId === userId,
          );
          if (!hasMember) {
            return chat;
          }

          return {
            ...chat,
            members: chat.members.map((member) =>
              member.userId === userId
                ? { ...member, user: { ...member.user, online: true } }
                : member,
            ),
          };
        }),
      );
    };

    const handleUserOffline = (userId: string) => {
      setChats((prevChats) =>
        prevChats.map((chat) => {
          const hasMember = chat.members?.some(
            (member) => member.userId === userId,
          );
          if (!hasMember) {
            return chat;
          }

          return {
            ...chat,
            members: chat.members.map((member) =>
              member.userId === userId
                ? { ...member, user: { ...member.user, online: false } }
                : member,
            ),
          };
        }),
      );
    };

    const handleNewChat = (newChat: Chat) => {
      const normalizedChat = normalizeChat(newChat);
      primeChatEncryption(normalizedChat);
      setChats((prevChats) =>
        prevChats.some((chat) => chat.id === normalizedChat.id)
          ? prevChats
          : sortChats([normalizedChat, ...prevChats]),
      );
    };

    const handleChatKeyUpdated = (update: ChatKeyUpdatePayload) => {
      updateCachedChatKeyEnvelope(update);
      setChats((prevChats) => mergeChatKeyUpdate(prevChats, update));
    };

    socket.on("newMessage", handleGlobalNewMessage);
    socket.on("newChat", handleNewChat);
    socket.on("chatKeyUpdated", handleChatKeyUpdated);
    socket.on("userOnline", handleUserOnline);
    socket.on("userOffline", handleUserOffline);

    return () => {
      socket.off("newMessage", handleGlobalNewMessage);
      socket.off("newChat", handleNewChat);
      socket.off("chatKeyUpdated", handleChatKeyUpdated);
      socket.off("userOnline", handleUserOnline);
      socket.off("userOffline", handleUserOffline);
    };
  }, [encryptionReady, markChatAsRead, selectedChat, socketRef, user?.id]);

  const unreadTotal = useMemo(
    () => chats.reduce((total, chat) => total + (chat.unreadCount ?? 0), 0),
    [chats],
  );

  const currentChat = chats.find((chat) => String(chat.id) === selectedChat);

  const handleSelectChat = useCallback(
    (chatId: string) => {
      setSelectedChat(chatId);
      markChatAsRead(chatId);
    },
    [markChatAsRead],
  );

  const handleChatCreated = useCallback(
    (newChat: Chat) => {
      const normalizedChat = normalizeChat(newChat);
      primeChatEncryption(normalizedChat);
      setChats((prevChats) =>
        prevChats.some((chat) => chat.id === normalizedChat.id)
          ? prevChats
          : sortChats([normalizedChat, ...prevChats]),
      );
      setSelectedChat(String(normalizedChat.id));
      markChatAsRead(String(normalizedChat.id));
      setShowNewChat(false);
    },
    [markChatAsRead],
  );

  return (
    <div className="min-h-screen bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob" />
      <div className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000" />
      <div className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000" />

      <div className="flex h-screen p-4 md:p-6 gap-4 md:gap-6 relative z-10">
        {currentChat ? (
          <>
            <div className="hidden md:block shrink-0">
              <Sidebar
                chats={chats}
                loading={loading}
                currentUserId={user?.id}
                selectedChat={selectedChat}
                unreadTotal={unreadTotal}
                onSelectChat={handleSelectChat}
                onNewChat={() => setShowNewChat(true)}
              />
            </div>
            <div className="flex-1 min-h-0 min-w-0 h-full w-full flex flex-col gap-3">
              {encryptionError && (
                <div className="rounded-2xl border border-rose-200 bg-white/70 px-4 py-3 text-sm text-rose-700 shadow-lg">
                  {encryptionError}
                </div>
              )}
              <ChatView
                chat={currentChat}
                currentUserId={user?.id}
                onClose={() => setSelectedChat(null)}
              />
            </div>
          </>
        ) : (
          <>
            <div className="w-full md:w-auto">
              <Sidebar
                chats={chats}
                loading={loading}
                currentUserId={user?.id}
                selectedChat={selectedChat}
                unreadTotal={unreadTotal}
                onSelectChat={handleSelectChat}
                onNewChat={() => setShowNewChat(true)}
              />
            </div>
            <div className="hidden md:flex flex-1 min-h-0 min-w-0 backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl items-center justify-center border border-white/20">
              <div className="text-center max-w-md px-6">
                <div className="w-24 h-24 mx-auto mb-6 bg-linear-to-br from-violet-400/20 to-rose-400/20 rounded-3xl flex items-center justify-center backdrop-blur-xl border border-white/30">
                  <svg
                    className="w-12 h-12 text-violet-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-800 mb-2">
                  {encryptionError
                    ? "Шифрування потребує уваги"
                    : "Оберіть чат"}
                </h3>
                <p className="text-gray-600 mb-8">
                  {encryptionError
                    ? encryptionError
                    : "Виберіть розмову зі списку для початку спілкування"}
                </p>

                {/* Demo Buttons */}
                {!encryptionError && (
                  <div className="flex flex-col gap-4 w-full">
                    <h4 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Демо Модалок і Тостів</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => setShowErrorModal(true)}
                        className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#e0508a]/10 to-[#e8253a]/10 text-[#e8253a] border border-[#e8253a]/20 font-medium hover:bg-[#e8253a]/20 transition-colors"
                      >
                        Error Modal
                      </button>
                      <button 
                        onClick={() => setShowSuccessModal(true)}
                        className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#6eddb8]/10 to-[#1fb87a]/10 text-[#0d6644] border border-[#1fb87a]/20 font-medium hover:bg-[#1fb87a]/20 transition-colors"
                      >
                        Success Modal
                      </button>
                      <button 
                        onClick={() => setShowErrorToast(true)}
                        className="px-4 py-3 rounded-xl bg-[#e8253a] text-white font-medium hover:brightness-110 shadow-lg shadow-[#e8253a]/20 transition-all"
                      >
                        Error Toast
                      </button>
                      <button 
                        onClick={() => setShowSuccessToast(true)}
                        className="px-4 py-3 rounded-xl bg-[#1fb87a] text-white font-medium hover:brightness-110 shadow-lg shadow-[#1fb87a]/20 transition-all"
                      >
                        Success Toast
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onChatCreated={handleChatCreated}
        />
      )}

      {/* Demo Modals & Toasts */}
      <Modal 
        type="error" 
        gradientFrom="#e0508a" 
        gradientTo="#e8253a" 
        isOpen={showErrorModal} 
        onClose={() => setShowErrorModal(false)}
      >
        <Modal.Icon />
        <Modal.Title>Щось пішло не так</Modal.Title>
        <Modal.Message>Не вдалося надіслати повідомлення. Перевірте підключення та спробуйте знову.</Modal.Message>
        <Modal.Button>Зрозуміло</Modal.Button>
      </Modal>

      <Modal 
        type="success" 
        gradientFrom="#6eddb8" 
        gradientTo="#1fb87a" 
        isOpen={showSuccessModal} 
        onClose={() => setShowSuccessModal(false)}
      >
        <Modal.Icon />
        <Modal.Title>Успішно!</Modal.Title>
        <Modal.Message>Повідомлення успішно відправлено та доправлено до адресата.</Modal.Message>
        <Modal.Button>Чудово</Modal.Button>
      </Modal>

      <Toast 
        type="error" 
        gradientFrom="#e0508a" 
        gradientTo="#e8253a" 
        isVisible={showErrorToast} 
        onClose={() => setShowErrorToast(false)}
      >
        <Toast.Icon />
        <Toast.Content>
          <Toast.Title>Помилка відправки</Toast.Title>
          <Toast.Message>Файл занадто великий для відправки</Toast.Message>
        </Toast.Content>
        <Toast.CloseButton />
      </Toast>

      <Toast 
        type="success" 
        gradientFrom="#6eddb8" 
        gradientTo="#1fb87a" 
        isVisible={showSuccessToast} 
        onClose={() => setShowSuccessToast(false)}
      >
        <Toast.Icon />
        <Toast.Content>
          <Toast.Title>Повідомлення надіслано</Toast.Title>
          <Toast.Message>Все пройшло успішно</Toast.Message>
        </Toast.Content>
        <Toast.CloseButton />
      </Toast>

      <style jsx>{`
        @keyframes blob {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
          100% {
            transform: translate(0px, 0px) scale(1);
          }
        }
        .animate-blob {
          animation: blob 10s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
      `}</style>
    </div>
  );
}
