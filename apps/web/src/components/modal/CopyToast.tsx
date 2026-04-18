"use client";

import { Toast } from "@/components/modal/toast_window";

interface CopyToastProps {
  isVisible: boolean;
  onClose: () => void;
}

export default function CopyToast({ isVisible, onClose }: CopyToastProps) {
  return (
    <Toast 
      type="success" 
      gradientFrom="#a78bfa" 
      gradientTo="#8b5cf6" 
      isVisible={isVisible} 
      onClose={onClose}
    >
      <Toast.Icon />
      <Toast.Content>
        <Toast.Title>Текст скопійовано</Toast.Title>
        <Toast.Message>Текст повідомлення додано до буферу обміну</Toast.Message>
      </Toast.Content>
      <Toast.CloseButton />
    </Toast>
  );
}
