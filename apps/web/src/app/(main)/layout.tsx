'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import type { ReactNode } from 'react';

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

