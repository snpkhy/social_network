"use client";

import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";

interface ContextMenuItemProps {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  variant?: "default" | "danger";
  hasSubmenu?: boolean;
}

export default function ContextMenuItem({
  icon: Icon,
  label,
  onClick,
  variant = "default",
  hasSubmenu = false,
}: ContextMenuItemProps) {
  const isDanger = variant === "danger";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        w-full flex items-center gap-3 px-4 py-2.5
        text-[15px] font-medium transition-colors duration-150
        rounded-xl cursor-pointer select-none
        ${isDanger
          ? "text-rose-500 hover:bg-rose-50/80"
          : "text-slate-800 hover:bg-violet-100/50"
        }
      `}

    >
      <Icon
        size={20}
        className={isDanger ? "text-rose-500" : "text-violet-600"}
        strokeWidth={2}
      />
      <span className="flex-1 text-left">{label}</span>
      {hasSubmenu && (
        <ChevronRight size={16} className="text-slate-400" />
      )}
    </button>
  );
}
