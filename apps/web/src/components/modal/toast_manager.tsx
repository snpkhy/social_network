'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

interface ToastData {
  id: string;
  type: 'error' | 'success';
  gradientFrom: string;
  gradientTo: string;
  title: string;
  message: string;
  duration?: number;
}

type ShowToastInput = Omit<ToastData, 'id'>;

interface ToastManagerContextValue {
  show: (toast: ShowToastInput) => void;
  dismiss: (id: string) => void;
}

// ─── Context ────────────────────────────────────────────────────────────────

const ToastManagerContext = createContext<ToastManagerContextValue | null>(null);

const MAX_TOASTS = 3;
const TOAST_GAP = 12;

let toastIdCounter = 0;

// ─── Provider ───────────────────────────────────────────────────────────────

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((input: ShowToastInput) => {
    const id = `toast-${++toastIdCounter}`;
    const duration = input.duration ?? 4000;
    const newToast: ToastData = { ...input, id, duration };

    setToasts((prev) => {
      const next = [...prev, newToast];
      // Якщо більше MAX_TOASTS — видаляємо найстаріший
      if (next.length > MAX_TOASTS) {
        const oldest = next[0];
        const timer = timersRef.current.get(oldest.id);
        if (timer) {
          clearTimeout(timer);
          timersRef.current.delete(oldest.id);
        }
        next.shift();
      }
      return next;
    });

    // Авто-закриття
    const timer = setTimeout(() => {
      timersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
    timersRef.current.set(id, timer);
  }, []);

  return (
    <ToastManagerContext.Provider value={{ show, dismiss }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastManagerContext.Provider>
  );
}

// ─── Hook ───────────────────────────────────────────────────────────────────

function useToast(): ToastManagerContextValue {
  const ctx = useContext(ToastManagerContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

// ─── Container ──────────────────────────────────────────────────────────────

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

// ─── Individual Toast ───────────────────────────────────────────────────────

function ToastItem({ toast, onDismiss }: { toast: ToastData; onDismiss: (id: string) => void }) {
  const [leaving, setLeaving] = useState(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const titleColor = toast.type === 'error' ? '#9b1030' : '#0d6644';
  const Icon = toast.type === 'error' ? AlertCircle : CheckCircle2;

  const handleClose = () => {
    if (leaving) return;
    setLeaving(true);
    leaveTimerRef.current = setTimeout(() => onDismiss(toast.id), 300);
  };

  // Cleanup on unmount
  const leaveTimerCleanup = leaveTimerRef.current;
  void leaveTimerCleanup; // suppress unused warning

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
            background: `linear-gradient(135deg, ${toast.gradientFrom}, ${toast.gradientTo})`,
            boxShadow: `0 4px 12px ${toast.gradientTo}55`,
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
            background: `linear-gradient(90deg, ${toast.gradientFrom}, ${toast.gradientTo})`,
            animation: leaving ? 'none' : `toastProgress ${toast.duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
}

// ─── Export ──────────────────────────────────────────────────────────────────

export { ToastProvider, useToast };
export type { ToastData, ShowToastInput };

// Приклад використання:
//
// // У layout або кореневому компоненті:
// <ToastProvider>
//   <App />
// </ToastProvider>
//
// // У будь-якому компоненті:
// const { show } = useToast();
// show({
//   type: 'success',
//   gradientFrom: '#6eddb8',
//   gradientTo: '#1fb87a',
//   title: 'Повідомлення надіслано',
//   message: 'Все пройшло успішно',
// });
