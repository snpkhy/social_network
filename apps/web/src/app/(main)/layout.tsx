'use client';

import "react-contexify/dist/ReactContexify.css";
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { CallProvider } from '@/components/call/CallProvider';
import { ToastProvider } from '@/components/modal/ToastManager';
import type { ReactNode } from 'react';

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  return (
    <ProtectedRoute>
      <ToastProvider>
        <CallProvider>{children}</CallProvider>
      </ToastProvider>
    </ProtectedRoute>
  );
}
