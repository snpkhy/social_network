'use client';

import "react-contexify/dist/ReactContexify.css";
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { ToastProvider } from '@/components/modal/ToastManager';
import type { ReactNode } from 'react';

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  return (
    <ProtectedRoute>
      <ToastProvider>{children}</ToastProvider>
    </ProtectedRoute>
  );
}

