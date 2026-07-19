"use client";

import { Menu, Item, contextMenu } from "react-contexify";
import {
  Reply,
  Pencil,
  Languages,
  Copy,
  Pin,
  PinOff,
  Send,
  CheckCircle,
  Trash2,
  ChevronRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import QuickReactions from "./QuickReactions";
import {
  getContextMessage,
  getContextIsSent,
  clearContextMessage,
} from "./contextMenuStore";
import type { Message } from "@/types/chat";

export const CONTEXT_MENU_ID = "message-context-menu";

export interface ContextMenuActions {
  onReply?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onTranslate?: (message: Message) => void;
  onCopy?: (message: Message) => void;
  onPin?: (message: Message) => void;
  onUnpin?: (message: Message) => void;
  isPinnedMessage?: (messageId: string) => boolean;
  onForward?: (message: Message) => void;
  onSelect?: (message: Message) => void;
  onDelete?: (message: Message) => void;
  onDeleteForEveryone?: (message: Message) => void;
  onReaction?: (emoji: string, message: Message) => void;
  isDirectChat?: boolean;
}

interface ContextMenuItemRowProps {
  icon: LucideIcon;
  label: string;
  variant?: "default" | "danger";
  hasSubmenu?: boolean;
}

function ContextMenuItemRow({
  icon: Icon,
  label,
  variant = "default",
  hasSubmenu = false,
}: ContextMenuItemRowProps) {
  const isDanger = variant === "danger";

  return (
    <div
      className={`flex items-center gap-2.5 w-full px-3 py-2 rounded-[14px] transition-colors duration-150 cursor-pointer ${
        isDanger ? "hover:bg-rose-50" : "hover:bg-slate-100/60"
      }`}
    >
      <Icon
        size={16}
        className={`shrink-0 ${isDanger ? "text-rose-500" : "text-slate-600"}`}
        strokeWidth={2}
      />
      <span
        className={`flex-1 text-left text-[13px] font-medium ${
          isDanger ? "text-rose-600 font-semibold" : "text-slate-700"
        }`}
      >
        {label}
      </span>
      {hasSubmenu && <ChevronRight size={16} className="text-slate-400" />}
    </div>
  );
}

type ContextWindowForChatsProps = ContextMenuActions;

export default function ContextWindowForChats({
  onReply,
  onEdit,
  onTranslate,
  onCopy,
  onPin,
  onUnpin,
  isPinnedMessage,
  onForward,
  onSelect,
  onDelete,
  onDeleteForEveryone,
  onReaction,
  isDirectChat = false,
}: ContextWindowForChatsProps) {
  return (
    <Menu
      id={CONTEXT_MENU_ID}
      animation="scale"
      onVisibilityChange={(isVisible) => {
        if (!isVisible) {
          clearContextMessage();
        }
      }}
    >
      {/* Card wrapper */}
      <div
        className="rounded-[22px] overflow-visible min-w-[240px] shadow-[0_8px_40px_rgba(0,0,0,0.12)] border border-white/60 p-1"
        style={{
          background:
            "linear-gradient(135deg, rgba(255, 255, 255, 0.85) 0%, rgba(248, 250, 255, 0.8) 100%)",
          backdropFilter: "blur(24px)",
        }}
      >
        {/* Quick Reactions */}
        <Item closeOnClick={false}>
          <QuickReactions
            onReaction={(emoji) => {
              const msg = getContextMessage();
              if (msg && onReaction) {
                onReaction(emoji, msg);
                contextMenu.hideAll();
              }
            }}
          />
        </Item>

        {/* Separator */}
        <div className="mx-3 my-1 h-px bg-slate-200/60" />

        {/* Menu items */}
        <div className="py-1">
          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onReply) onReply(msg);
            }}
          >
            <ContextMenuItemRow icon={Reply} label="Відповісти" />
          </Item>

          <Item
            hidden={() => {
              const msg = getContextMessage();
              return !getContextIsSent() || !msg || Boolean(msg.deletedAt);
            }}
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onEdit) onEdit(msg);
            }}
          >
            <ContextMenuItemRow icon={Pencil} label="Редагувати" />
          </Item>

          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onTranslate) onTranslate(msg);
            }}
          >
            <ContextMenuItemRow icon={Languages} label="Перекласти" />
          </Item>

          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onCopy) onCopy(msg);
            }}
          >
            <ContextMenuItemRow icon={Copy} label="Копіювати текст" />
          </Item>

          {/* Pin / Unpin option */}
          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (!msg) return;
              const pinned = isPinnedMessage?.(msg.id) ?? false;
              if (pinned && onUnpin) {
                onUnpin(msg);
              } else if (!pinned && onPin) {
                onPin(msg);
              }
            }}
          >
            {(() => {
              const msg = getContextMessage();
              const pinned = msg ? (isPinnedMessage?.(msg.id) ?? false) : false;
              return (
                <ContextMenuItemRow
                  icon={pinned ? PinOff : Pin}
                  label={pinned ? "Відкріпити" : "Прикріпити"}
                />
              );
            })()}
          </Item>

          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onForward) onForward(msg);
            }}
          >
            <ContextMenuItemRow icon={Send} label="Переслати" hasSubmenu />
          </Item>

          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onSelect) onSelect(msg);
            }}
          >
            <ContextMenuItemRow icon={CheckCircle} label="Вибрати" />
          </Item>
        </div>

        {/* Separator before delete */}
        <div className="mx-3 my-1 h-px bg-slate-200/60" />

        {/* Delete own message */}
        <div className="py-1">
          <Item
            hidden={() => {
              const msg = getContextMessage();
              return !getContextIsSent() || !msg || Boolean(msg.deletedAt);
            }}
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onDelete) onDelete(msg);
            }}
          >
            <ContextMenuItemRow icon={Trash2} label="Видалити" variant="danger" />
          </Item>

          {/* Delete other user's message (only in direct chats) */}
          <Item
            hidden={() => {
              const msg = getContextMessage();
              return !isDirectChat || getContextIsSent() || !msg || Boolean(msg.deletedAt);
            }}
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onDeleteForEveryone) onDeleteForEveryone(msg);
            }}
          >
            <ContextMenuItemRow icon={Trash2} label="Видалити для всіх" variant="danger" />
          </Item>
        </div>
      </div>
    </Menu>
  );
}
