import { FileText, Download } from "lucide-react";

interface MediaImageBubbleProps {
  mediaUrl: string;
  isSent: boolean;
  createdAt: string;
  caption?: string | null | undefined;
  onClick?: (() => void) | undefined;
}

/**
 * Renders a clickable image thumbnail with a timestamp overlay and optional caption.
 * Responsible only for image media — separating this from file-card
 * rendering gives each component a single reason to change (SRP).
 */
export default function MediaImageBubble({
  mediaUrl,
  isSent,
  createdAt,
  caption,
  onClick,
}: MediaImageBubbleProps) {
  const time = new Date(createdAt).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const handleClick = (e: React.MouseEvent) => {
    if (onClick) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div onClick={handleClick} className="w-full flex flex-col">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaUrl}
        alt="media"
        className="block max-w-full max-h-72 w-full object-cover select-none"
      />
      {caption ? (
        <div className={`px-3.5 py-2 flex flex-col relative ${isSent ? "text-white" : "text-gray-800"}`}>
          <span className="text-[14px] leading-snug break-words whitespace-pre-wrap [overflow-wrap:anywhere] pb-3.5">
            {caption}
          </span>
          <div
            className={`absolute bottom-1 right-2.5 text-[10px] font-medium ${
              isSent ? "text-white/70" : "text-gray-500/80"
            }`}
          >
            {time}
          </div>
        </div>
      ) : (
        <div
          className={`flex justify-end px-2.5 pb-1.5 pt-1 ${
            isSent ? "text-white/70" : "text-gray-500/80"
          }`}
        >
          <span className="text-[10px] font-medium">{time}</span>
        </div>
      )}
    </div>
  );
}

interface MediaFileBubbleProps {
  mediaUrl: string;
  fileName: string;
  isSent: boolean;
}

/**
 * Renders a download card for non-image file attachments.
 * Responsible only for file-card rendering (SRP).
 */
export function MediaFileBubble({
  mediaUrl,
  fileName,
  isSent,
}: MediaFileBubbleProps) {
  return (
    <a
      href={mediaUrl}
      download={fileName}
      className={`flex items-center gap-3 px-3.5 py-2.5 ${
        isSent ? "text-white" : "text-gray-800"
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
          isSent ? "bg-white/20" : "bg-violet-100"
        }`}
      >
        <FileText size={20} className={isSent ? "text-white" : "text-violet-500"} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{fileName}</p>
        <p
          className={`text-[11px] ${
            isSent ? "text-white/70" : "text-gray-400"
          }`}
        >
          Завантажити
        </p>
      </div>
      <Download
        size={16}
        className={`shrink-0 ${isSent ? "text-white/80" : "text-violet-400"}`}
      />
    </a>
  );
}
