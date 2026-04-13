'use client';

import { createContext, useContext, useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

// ─── Context ────────────────────────────────────────────────────────────────

interface ModalContextValue {
  type: 'error' | 'success';
  gradientFrom: string;
  gradientTo: string;
  titleColor: string;
  onClose: () => void;
}

const ModalContext = createContext<ModalContextValue | null>(null);

function useModalContext(): ModalContextValue {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('Modal sub-components must be used inside <Modal>');
  return ctx;
}

// ─── Root ────────────────────────────────────────────────────────────────────

interface ModalProps {
  isOpen: boolean;
  type: 'error' | 'success';
  gradientFrom: string;
  gradientTo: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalRoot({ isOpen, type, gradientFrom, gradientTo, onClose, children }: ModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const titleColor = type === 'error' ? '#9b1030' : '#0d6644';

  // Фокус при відкритті
  useEffect(() => {
    if (isOpen) closeBtnRef.current?.focus();
  }, [isOpen]);

  // Закриття по Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Блокуємо скрол
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <ModalContext.Provider value={{ type, gradientFrom, gradientTo, titleColor, onClose }}>
      <style>{`
        @keyframes modalOverlayIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes modalCardIn {
          from { opacity: 0; transform: scale(0.88) translateY(24px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>

      {/* Overlay */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby="modal-desc"
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
        style={{ animation: 'modalOverlayIn 0.2s ease-out' }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        {/* Card */}
        <div
          className="bg-white rounded-3xl pt-10 pb-8 px-8 w-full max-w-[400px] flex flex-col items-center gap-4 shadow-[0_24px_64px_rgba(0,0,0,0.12)]"
          style={{ animation: 'modalCardIn 0.3s cubic-bezier(0.34,1.56,0.64,1)' }}
        >
          {children}
        </div>
      </div>
    </ModalContext.Provider>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function ModalIcon() {
  const { type, gradientFrom, gradientTo } = useModalContext();
  const Icon = type === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div
      className="w-[72px] h-[72px] rounded-full flex items-center justify-center shrink-0"
      style={{
        background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
        boxShadow: `0 8px 24px ${gradientTo}66`,
      }}
    >
      <Icon size={30} color="white" strokeWidth={2} />
    </div>
  );
}

function ModalTitle({ children }: { children: React.ReactNode }) {
  const { titleColor } = useModalContext();
  return (
    <p
      id="modal-title"
      className="m-0 text-[1.2rem] font-bold text-center leading-snug"
      style={{ color: titleColor }}
    >
      {children}
    </p>
  );
}

function ModalMessage({ children }: { children: React.ReactNode }) {
  return (
    <p id="modal-desc" className="m-0 text-sm text-gray-500 text-center leading-relaxed">
      {children}
    </p>
  );
}

function ModalButton({ children, closeBtnRef }: { children: React.ReactNode; closeBtnRef?: React.RefObject<HTMLButtonElement | null> }) {
  const { gradientFrom, gradientTo, onClose } = useModalContext();
  return (
    <button
      ref={closeBtnRef}
      onClick={onClose}
      className="mt-2 w-full py-[0.85rem] rounded-[14px] border-none text-white text-base font-semibold cursor-pointer transition-all duration-150 hover:brightness-110 hover:-translate-y-px active:brightness-95 active:translate-y-0"
      style={{
        background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
        boxShadow: `0 6px 20px ${gradientTo}66`,
      }}
    >
      {children}
    </button>
  );
}

// ─── Compound export ─────────────────────────────────────────────────────────

const Modal = Object.assign(ModalRoot, {
  Icon: ModalIcon,
  Title: ModalTitle,
  Message: ModalMessage,
  Button: ModalButton,
});

export { Modal };
export type { ModalProps };

// Приклад використання:
//
// <Modal type="error" gradientFrom="#e0508a" gradientTo="#e8253a" isOpen={isOpen} onClose={close}>
//   <Modal.Icon />
//   <Modal.Title>Щось пішло не так</Modal.Title>
//   <Modal.Message>Не вдалося надіслати повідомлення. Спробуйте знову.</Modal.Message>
//   <Modal.Button>Зрозуміло</Modal.Button>
// </Modal>
