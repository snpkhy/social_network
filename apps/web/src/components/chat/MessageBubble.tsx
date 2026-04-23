import { useContextMenu } from "react-contexify";
import type { Message } from "@/types/chat";
import VoiceMessageBubble from "./VoiceMessageBubble";
import { CONTEXT_MENU_ID } from "@/components/context-window/ContextWindowForChats";
import { setContextMessage } from "@/components/context-window/contextMenuStore";

interface MessageBubbleProps {
  message: Message;
  isSent: boolean;
  showSender?: boolean;
  roomKey: CryptoKey | null;
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MessageBubble({ message, isSent, showSender = false, roomKey }: MessageBubbleProps) {
  const { show } = useContextMenu({ id: CONTEXT_MENU_ID });

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMessage(message, isSent);
    show({ event: e, props: { message, isSent } });
  };

  if (message.voiceUrl) {
    return (
      <VoiceMessageBubble
        message={message as any}
        isSent={isSent}
        showSender={showSender}
        onContextMenu={handleContextMenu}
        roomKey={roomKey}
      />
    );
  }

  const text = message.text ?? "[Зашифроване повідомлення]";

  return (
    <div className={`flex ${isSent ? "justify-end" : "justify-start"}`}>
      <div
        onContextMenu={handleContextMenu}
        className={`max-w-[75%] sm:max-w-md min-w-[60px] px-3.5 py-2 rounded-[20px] shadow-sm flex flex-col relative ${
          isSent
            ? "bg-linear-to-tr from-violet-500 to-rose-400 text-white rounded-br-[4px]"
            : "bg-white/80 backdrop-blur-xl border border-white/40 text-gray-800 rounded-bl-[4px]"
        }`}
      >
        {!isSent && showSender && (
          <p className="text-[11px] font-semibold text-violet-600 mb-0.5">
            {message.sender?.username}
          </p>
        )}

        <div className="relative">
          <span className="text-[15px] leading-snug break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
            {text}
            {/* Inline spacer to reserve space for the absolutely positioned timestamp */}
            <span className="inline-block w-11 h-1" />
          </span>
          <span
            className={`absolute bottom-0 right-0 text-[10px] font-medium leading-none ${
              isSent ? "text-white/80" : "text-gray-500/80"
            }`}
          >
            {formatTime(message.createdAt)}
          </span>
        </div>
      </div>
    </div>
  );
}
