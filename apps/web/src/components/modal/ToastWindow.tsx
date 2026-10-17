'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

// ─── Context ────────────────────────────────────────────────────────────────

interface ToastContextValue {
  type: 'error' | 'success';
  gradientFrom: string;
  gradientTo: string;
  titleColor: string;
  duration: number;
  leaving: boolean;
  handleClose: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function useToastContext(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('Toast sub-components must be used inside <Toast>');
  return ctx;
}

// ─── Root ────────────────────────────────────────────────────────────────────

interface ToastProps {
  isVisible: boolean;
  type: 'error' | 'success';
  gradientFrom: string;
  gradientTo: string;
  duration?: number;
  onClose: () => void;
  children: React.ReactNode;
}

function ToastRoot({
  isVisible,
  type,
  gradientFrom,
  gradientTo,
  duration = 4000,
  onClose,
  children,
}: ToastProps) {
  const [leaving, setLeaving] = useState(false);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleColor = type === 'error' ? '#9b1030' : '#0d6644';

  const clearAllTimers = () => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    if (leaveAnimTimerRef.current) {
      clearTimeout(leaveAnimTimerRef.current);
      leaveAnimTimerRef.current = null;
    }
  };

  const handleClose = () => {
    clearAllTimers();
    setLeaving(true);
    leaveAnimTimerRef.current = setTimeout(onClose, 300);
  };

  useEffect(() => {
    if (!isVisible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the leave animation when the toast is hidden
      setLeaving(false);
      return;
    }

    // При кожному відкритті — скидаємо все і ставимо новий таймер
    clearAllTimers();
    setLeaving(false);
    autoCloseTimerRef.current = setTimeout(handleClose, duration);

    return () => { clearAllTimers(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible, duration]);

  if (!isVisible && !leaving) return null;

  return (
    <ToastContext.Provider value={{ type, gradientFrom, gradientTo, titleColor, duration, leaving, handleClose }}>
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
        role="alert"
        aria-live="assertive"
        className="fixed top-6 right-6 z-10000 w-[min(360px,calc(100vw-3rem))] bg-white rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden"
        style={{
          animation: leaving
            ? 'toastSlideOut 0.3s cubic-bezier(0.4,0,1,1) forwards'
            : 'toastSlideIn 0.35s cubic-bezier(0.34,1.56,0.64,1)',
        }}
      >
        {/* Основний рядок */}
        <div className="flex items-center gap-3.5 px-4 py-3.5">
          {children}
        </div>

        {/* ProgressBar виноситься окремо — поза flex-рядком */}
        <ToastProgressBar />
      </div>
    </ToastContext.Provider>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function ToastIcon() {
  const { type, gradientFrom, gradientTo } = useToastContext();
  const Icon = type === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div
      className="w-10.5 h-10.5 rounded-full flex items-center justify-center shrink-0"
      style={{
        background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
        boxShadow: `0 4px 12px ${gradientTo}55`,
      }}
    >
      <Icon size={20} color="white" strokeWidth={2.5} />
    </div>
  );
}

function ToastTitle({ children }: { children: React.ReactNode }) {
  const { titleColor } = useToastContext();
  return (
    <p className="m-0 text-[0.875rem] font-bold leading-snug" style={{ color: titleColor }}>
      {children}
    </p>
  );
}

function ToastMessage({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 mt-0.5 text-[0.775rem] text-gray-500 leading-snug overflow-hidden text-ellipsis whitespace-nowrap">
      {children}
    </p>
  );
}

function ToastContent({ children }: { children: React.ReactNode }) {
  return <div className="flex-1 min-w-0 flex flex-col">{children}</div>;
}

function ToastCloseButton() {
  const { handleClose } = useToastContext();
  return (
    <button
      onClick={handleClose}
      aria-label="Закрити"
      className="bg-transparent border-none cursor-pointer text-gray-400 p-1 rounded-md shrink-0 transition-colors duration-150 hover:text-gray-600 hover:bg-gray-100"
    >
      <X size={16} strokeWidth={2} />
    </button>
  );
}

function ToastProgressBar() {
  const { gradientFrom, gradientTo, duration, leaving } = useToastContext();
  return (
    <div className="h-0.75 bg-gray-100">
      <div
        className="h-full"
        style={{
          background: `linear-gradient(90deg, ${gradientFrom}, ${gradientTo})`,
          animation: leaving ? 'none' : `toastProgress ${duration}ms linear forwards`,
        }}
      />
    </div>
  );
}

// ─── Compound export ─────────────────────────────────────────────────────────

const Toast = Object.assign(ToastRoot, {
  Icon: ToastIcon,
  Title: ToastTitle,
  Message: ToastMessage,
  Content: ToastContent,
  CloseButton: ToastCloseButton,
  ProgressBar: ToastProgressBar,
});

export { Toast };
export type { ToastProps };

// Приклад використання:
//
// <Toast type="success" gradientFrom="#6eddb8" gradientTo="#1fb87a" isVisible={visible} onClose={hide}>
//   <Toast.Icon />
//   <Toast.Content>
//     <Toast.Title>Повідомлення надіслано</Toast.Title>
//     <Toast.Message>Все пройшло успішно</Toast.Message>
//   </Toast.Content>
//   <Toast.CloseButton />
// </Toast>
