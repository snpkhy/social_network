import type { Message } from "@/types/chat";
import VoiceMessageBubble from "./VoiceMessageBubble";

interface MessageBubbleProps {
  message: Message;
  isSent: boolean;
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MessageBubble({ message, isSent }: MessageBubbleProps) {
  if (message.voiceUrl) {
    return <VoiceMessageBubble message={message} isSent={isSent} />;
  }

  const text = message.text ?? "[Зашифроване повідомлення]";

  return (
    <div className={`flex ${isSent ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-md min-w-0 px-5 py-3 rounded-2xl shadow-xl backdrop-blur-xl ${
          isSent
            ? "bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-br-md"
            : "bg-white/50 border border-white/30 text-gray-800 rounded-bl-md"
        }`}
      >
        {!isSent && (
          <p className="text-xs font-semibold mb-1 text-violet-600">
            {message.sender?.username}
          </p>
        )}

        <p className="text-sm mb-1 break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
          {text}
        </p>
        <span
          className={`text-xs ${isSent ? "text-white/80" : "text-gray-600"}`}
        >
          {formatTime(message.createdAt)}
        </span>
      </div>
    </div>
  );
}
