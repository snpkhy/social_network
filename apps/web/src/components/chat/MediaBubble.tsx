import { FileText, Download } from "lucide-react";
import { resolveUploadUrl } from "@/lib/uploads";

interface MediaImageBubbleProps {
  mediaUrl: string;
  isSent: boolean;
  caption?: string | null | undefined;
  onClick?: (() => void) | undefined;
}

/**
 * Renders a clickable image thumbnail with an optional caption.
 * Timestamp and reactions are rendered by the parent MessageBubble (SRP).
 */
export default function MediaImageBubble({
  mediaUrl,
  isSent,
  caption,
  onClick,
}: MediaImageBubbleProps) {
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
        src={resolveUploadUrl(mediaUrl)}
        alt="media"
        className="block max-w-full max-h-72 w-full object-cover select-none"
      />
      {caption && (
        <div className={`px-3.5 pt-2 pb-1 flex flex-col ${isSent ? "text-white" : "text-gray-800"}`}>
          <span className="text-[14px] leading-snug break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
            {caption}
          </span>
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
      href={resolveUploadUrl(mediaUrl)}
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
