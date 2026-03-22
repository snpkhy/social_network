'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';

export type AuthUser = {
  id: string;
  phone: string;
  username: string;
  avatarUrl?: string | null;
  bio?: string | null;
  online?: boolean;
  lastSeen?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

type AuthContextValue = {
  isAuthenticated: boolean | null;
  user: AuthUser | null;
  loading: boolean;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const socketRef = useSocket();

  const checkAuth = useCallback(async () => {
    try {
      setLoading(true);
      const userData = await api.getMe();
      setUser(userData);
      setIsAuthenticated(true);
    } catch {
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  /** Позначити себе онлайн у БД на всіх сторінках (раніше лише /home викликав userConnected). */
  useEffect(() => {
    if (!user?.id) return;
    const socket = socketRef.current;
    if (!socket) return;

    const uid = user.id;
    const announce = () => {
      socket.emit('userConnected', uid);
      setUser((prev) => (prev?.id === uid ? { ...prev, online: true } : prev));
    };

    if (socket.connected) announce();
    socket.on('connect', announce);
    return () => {
      socket.off('connect', announce);
    };
  }, [user?.id, socketRef]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch (e) {
      console.error('Logout failed', e);
    }
    setIsAuthenticated(false);
    setUser(null);
    router.push('/auth/login');
  }, [router]);

  const value = useMemo(
    () => ({
      isAuthenticated,
      user,
      loading,
      logout,
      refresh: checkAuth,
    }),
    [isAuthenticated, user, loading, logout, checkAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
