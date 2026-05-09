'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { CallProvider } from '@/components/call/CallProvider';
import type { ReactNode } from 'react';

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  return (
    <ProtectedRoute>
      <CallProvider>{children}</CallProvider>
    </ProtectedRoute>
  );
}

