"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";

export type AuthUser = {
  id: string;
  phone: string;
  username: string;
  avatarUrl?: string | null;
  bio?: string | null;
  encryptionPublicKey?: string | null;
  encryptionPublicKeyAlgorithm?: string | null;
  encryptionKeyFingerprint?: string | null;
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
  const pathname = usePathname();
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
    if (pathname.startsWith("/auth")) {
      // Auth screens are public; skip session probing to avoid expected 401 noise.
      authCheckIdRef.current += 1;
      setLoading(false);
      setIsAuthenticated(false);
      setUser(null);
      return;
    }

    checkAuth();
  }, [checkAuth, pathname]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || isAuthenticated === null) return;

    if (isAuthenticated) {
      if (!socket.connected) {
        socket.connect();
      }
      setUser((prev) => (prev ? { ...prev, online: true } : prev));
      return;
    }

    socket.disconnect();
  }, [isAuthenticated, socketRef]);

  const logout = useCallback(async () => {
    const socket = socketRef.current;
    try {
      await api.logout();
    } catch (e) {
      console.error("Logout failed", e);
    }
    socket?.disconnect();
    setIsAuthenticated(false);
    setUser(null);
    router.push("/auth/login");
  }, [router, socketRef]);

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
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
