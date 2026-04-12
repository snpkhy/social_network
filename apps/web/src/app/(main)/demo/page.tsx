'use client';

import { useState } from 'react';
import { Modal } from '@/components/modal/modal_window';
import { Toast } from '@/components/modal/toast_window';

export default function DemoPage() {
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorToast, setShowErrorToast] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  return (
    <div className="min-h-screen bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 flex items-center justify-center p-8">
      <div className="text-center max-w-md w-full">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Демо: Modal & Toast</h1>
        <p className="text-gray-600 mb-8">Натисніть будь-яку кнопку, щоб побачити компонент у дії.</p>

        <div className="flex flex-col gap-4 w-full">
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowErrorModal(true)}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#e0508a]/10 to-[#e8253a]/10 text-[#e8253a] border border-[#e8253a]/20 font-medium hover:bg-[#e8253a]/20 transition-colors"
            >
              Error Modal
            </button>
            <button
              onClick={() => setShowSuccessModal(true)}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#6eddb8]/10 to-[#1fb87a]/10 text-[#0d6644] border border-[#1fb87a]/20 font-medium hover:bg-[#1fb87a]/20 transition-colors"
            >
              Success Modal
            </button>
            <button
              onClick={() => setShowErrorToast(true)}
              className="px-4 py-3 rounded-xl bg-[#e8253a] text-white font-medium hover:brightness-110 shadow-lg shadow-[#e8253a]/20 transition-all"
            >
              Error Toast
            </button>
            <button
              onClick={() => setShowSuccessToast(true)}
              className="px-4 py-3 rounded-xl bg-[#1fb87a] text-white font-medium hover:brightness-110 shadow-lg shadow-[#1fb87a]/20 transition-all"
            >
              Success Toast
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <Modal
        type="error"
        gradientFrom="#e0508a"
        gradientTo="#e8253a"
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
      >
        <Modal.Icon />
        <Modal.Title>Щось пішло не так</Modal.Title>
        <Modal.Message>Не вдалося надіслати повідомлення. Перевірте підключення та спробуйте знову.</Modal.Message>
        <Modal.Button>Зрозуміло</Modal.Button>
      </Modal>

      <Modal
        type="success"
        gradientFrom="#6eddb8"
        gradientTo="#1fb87a"
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
      >
        <Modal.Icon />
        <Modal.Title>Успішно!</Modal.Title>
        <Modal.Message>Повідомлення успішно відправлено та доправлено до адресата.</Modal.Message>
        <Modal.Button>Чудово</Modal.Button>
      </Modal>

      {/* Toasts */}
      <Toast
        type="error"
        gradientFrom="#e0508a"
        gradientTo="#e8253a"
        isVisible={showErrorToast}
        onClose={() => setShowErrorToast(false)}
      >
        <Toast.Icon />
        <Toast.Content>
          <Toast.Title>Помилка відправки</Toast.Title>
          <Toast.Message>Файл занадто великий для відправки</Toast.Message>
        </Toast.Content>
        <Toast.CloseButton />
      </Toast>

      <Toast
        type="success"
        gradientFrom="#6eddb8"
        gradientTo="#1fb87a"
        isVisible={showSuccessToast}
        onClose={() => setShowSuccessToast(false)}
      >
        <Toast.Icon />
        <Toast.Content>
          <Toast.Title>Повідомлення надіслано</Toast.Title>
          <Toast.Message>Все пройшло успішно</Toast.Message>
        </Toast.Content>
        <Toast.CloseButton />
      </Toast>
    </div>
  );
}
