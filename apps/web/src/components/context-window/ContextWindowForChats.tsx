"use client";

import { Menu, Item, type ItemParams } from "react-contexify";
import {
  Reply,
  Languages,
  Copy,
  Pin,
  Send,
  CheckCircle,
  Trash2,
  ChevronRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import QuickReactions from "./QuickReactions";
import { getContextMessage, clearContextMessage } from "./contextMenuStore";
import type { Message } from "@/types/chat";

export const CONTEXT_MENU_ID = "message-context-menu";

export interface ContextMenuActions {
  onReply?: (message: Message) => void;
  onTranslate?: (message: Message) => void;
  onCopy?: (message: Message) => void;
  onPin?: (message: Message) => void;
  onForward?: (message: Message) => void;
  onSelect?: (message: Message) => void;
  onDelete?: (message: Message) => void;
  onReaction?: (emoji: string, message: Message) => void;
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
      className={`flex items-center gap-2.5 w-full px-3 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer ${
        isDanger ? "hover:bg-rose-50/60" : "hover:bg-violet-100/40"
      }`}
    >
      <Icon
        size={16}
        className={`shrink-0 ${isDanger ? "text-rose-500" : "text-violet-600"}`}
        strokeWidth={2}
      />
      <span
        className={`flex-1 text-left text-[13px] font-medium ${
          isDanger ? "text-rose-500" : "text-slate-800"
        }`}
      >
        {label}
      </span>
      {hasSubmenu && <ChevronRight size={16} className="text-slate-400" />}
    </div>
  );
}

type MenuItemProps = {
  message: Message;
  isSent: boolean;
};

type ContextWindowForChatsProps = ContextMenuActions;

export default function ContextWindowForChats({
  onReply,
  onTranslate,
  onCopy,
  onPin,
  onForward,
  onSelect,
  onDelete,
  onReaction,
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
        className="rounded-[16px] overflow-visible min-w-[200px] shadow-2xl border border-white/50"
        style={{
          background: "linear-gradient(145deg, rgba(253,242,248,0.97) 0%, rgba(245,235,255,0.97) 50%, rgba(255,245,247,0.97) 100%)",
          backdropFilter: "blur(20px)",
        }}
      >
        {/* Quick Reactions */}
        <Item
          closeOnClick={false}
        >
          <QuickReactions
            onReaction={(emoji) => {
              const msg = getContextMessage();
              if (msg && onReaction) {
                onReaction(emoji, msg);
              }
            }}
          />
        </Item>

        {/* Separator */}
        <div className="mx-4 h-px bg-violet-200/30" />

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

          <Item
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onPin) onPin(msg);
            }}
          >
            <ContextMenuItemRow icon={Pin} label="Прикріпити" />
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
        <div className="mx-4 h-px bg-violet-200/30" />

        {/* Delete */}
        <div className="py-1">
          <Item
            hidden={({ props }: { props?: MenuItemProps }) => {
              const msg = getContextMessage() || props?.message;
              // If we can't determine, assume not sent to hide it safely
              if (!msg) return true;
              // Wait, hidden takes a function. We can just use the store:
              // Actually for hidden we need to determine dynamically or use props.
              // Let's rely on getContextMessage if it's there.
              const isSent = props?.isSent;
              return !isSent;
            }}
            onClick={() => {
              const msg = getContextMessage();
              if (msg && onDelete) onDelete(msg);
            }}
          >
            <ContextMenuItemRow icon={Trash2} label="Видалити" variant="danger" />
          </Item>
        </div>
      </div>
    </Menu>
  );
}
