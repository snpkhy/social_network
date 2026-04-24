"use client";

import { X, Trash2 } from "lucide-react";

interface SelectionToolbarProps {
  selectedCount: number;
  onCancel: () => void;
  onDelete: () => void;
}

export default function SelectionToolbar({
  selectedCount,
  onCancel,
  onDelete,
}: SelectionToolbarProps) {
  return (
    <div className="px-4 md:px-6 py-3 border-t border-white/20 backdrop-blur-xl bg-violet-50/60 flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-200">
      <button
        type="button"
        onClick={onCancel}
        className="p-2.5 text-slate-500 hover:text-slate-700 hover:bg-white/50 rounded-xl transition-all"
        aria-label="Скасувати вибір"
      >
        <X size={20} />
      </button>

      <span className="flex-1 text-sm font-semibold text-violet-700">
        {selectedCount === 0
          ? "Оберіть повідомлення"
          : `Вибрано: ${selectedCount}`}
      </span>

      <button
        type="button"
        onClick={onDelete}
        disabled={selectedCount === 0}
        className="flex items-center gap-2 px-4 py-2 bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl hover:bg-rose-600 active:scale-95 transition-all shadow-md"
        aria-label={`Видалити ${selectedCount} повідомлень`}
      >
        <Trash2 size={16} />
        Видалити{selectedCount > 0 ? ` (${selectedCount})` : ""}
      </button>
    </div>
  );
}
