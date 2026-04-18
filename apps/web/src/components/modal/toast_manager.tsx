'use client';

import { createContext, useCallback, useContext, useRef, useState, useMemo, useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface ToastData {
  id: string;
  type: 'error' | 'success';
  title: string;
  message: string;
  duration?: number;
}

type ShowToastInput = Omit<ToastData, 'id'>;

interface ToastManagerContextValue {
  show: (toast: ShowToastInput) => void;
  dismiss: (id: string) => void;
}

const ToastManagerContext = createContext<ToastManagerContextValue | null>(null);

const MAX_TOASTS = 3;
const TOAST_GAP = 12;

const TOAST_THEMES = {
  error: {
    gradientFrom: '#e0508a',
    gradientTo: '#e8253a',
    titleColor: '#9b1030',
    Icon: AlertCircle,
  },
  success: {
    gradientFrom: '#6eddb8',
    gradientTo: '#1fb87a',
    titleColor: '#0d6644',
    Icon: CheckCircle2,
  },
};

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((input: ShowToastInput) => {
    const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const duration = input.duration ?? 4000;
    const newToast: ToastData = { ...input, id, duration };

    setToasts((prev) => {
      const next = [...prev, newToast];
      // Якщо більше MAX_TOASTS — видаляємо найстаріший
      if (next.length > MAX_TOASTS) {
        next.shift();
      }
      return next;
    });
  }, []);

  const contextValue = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastManagerContext.Provider value={contextValue}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastManagerContext.Provider>
  );
}

function useToast(): ToastManagerContextValue {
  const ctx = useContext(ToastManagerContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

function ToastContainer({ toasts, onDismiss }: { toasts: ToastData[]; onDismiss: (id: string) => void }) {
  return (
    <>
      <style>{`
        @keyframes toastSlideIn {
          from { opacity: 0; transform: translateX(110%); }
          to   { opacity: 1; transform: translateX(0);    }
        }
        @keyframes toastSlideOut {
          from { opacity: 1; transform: translateX(0);    }
          to   { opacity: 0; transform: translateX(110%); }
        }
        @keyframes toastProgress {
          from { width: 100%; }
          to   { width: 0%;   }
        }
      `}</style>

      <div
        aria-live="assertive"
        className="fixed top-6 right-6 z-[10000] flex flex-col items-end"
        style={{ gap: `${TOAST_GAP}px` }}
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
    </>
  );
}

function ToastItem({ toast, onDismiss }: { toast: ToastData; onDismiss: (id: string) => void }) {
  const [leaving, setLeaving] = useState(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const theme = TOAST_THEMES[toast.type];
  const { titleColor, Icon, gradientFrom, gradientTo } = theme;

  const handleClose = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    leaveTimerRef.current = setTimeout(() => onDismiss(toast.id), 300);
  }, [leaving, onDismiss, toast.id]);

  useEffect(() => {
    const duration = toast.duration ?? 4000;
    const autoCloseTimer = setTimeout(() => {
      handleClose();
    }, duration);

    return () => {
      clearTimeout(autoCloseTimer);
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current);
      }
    };
  }, [handleClose, toast.duration]);

  return (
    <div
      role="alert"
      className="w-[min(360px,calc(100vw-3rem))] bg-white rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden"
      style={{
        animation: leaving
          ? 'toastSlideOut 0.3s cubic-bezier(0.4,0,1,1) forwards'
          : 'toastSlideIn 0.35s cubic-bezier(0.34,1.56,0.64,1)',
      }}
    >
      <div className="flex items-center gap-3.5 px-4 py-3.5">
        {/* Icon */}
        <div
          className="w-[42px] h-[42px] rounded-full flex items-center justify-center shrink-0"
          style={{
            background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
            boxShadow: `0 4px 12px ${gradientTo}55`,
          }}
        >
          <Icon size={20} color="white" strokeWidth={2.5} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <p className="m-0 text-[0.875rem] font-bold leading-snug" style={{ color: titleColor }}>
            {toast.title}
          </p>
          <p className="m-0 mt-0.5 text-[0.775rem] text-gray-500 leading-snug overflow-hidden text-ellipsis whitespace-nowrap">
            {toast.message}
          </p>
        </div>

        {/* Close */}
        <button
          onClick={handleClose}
          aria-label="Закрити"
          className="bg-transparent border-none cursor-pointer text-gray-400 p-1 rounded-md shrink-0 transition-colors duration-150 hover:text-gray-600 hover:bg-gray-100"
        >
          <X size={16} strokeWidth={2} />
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-[3px] bg-gray-100">
        <div
          className="h-full"
          style={{
            background: `linear-gradient(90deg, ${gradientFrom}, ${gradientTo})`,
            animation: leaving ? 'none' : `toastProgress ${toast.duration ?? 4000}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
}

export { ToastProvider, useToast };
export type { ToastData, ShowToastInput };
