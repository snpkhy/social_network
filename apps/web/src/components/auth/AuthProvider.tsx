"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import { resetChatEncryptionCaches } from "@/lib/e2ee";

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
  refresh: () => Promise<boolean>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const socketRef = useSocket();
  const authCheckIdRef = useRef(0);

  const checkAuth = useCallback(async () => {
    const authCheckId = ++authCheckIdRef.current;

    try {
      setLoading(true);
      const userData = await api.getMe();
      if (authCheckId !== authCheckIdRef.current) {
        return false;
      }
      setUser(userData);
      setIsAuthenticated(true);
      return true;
    } catch {
      if (authCheckId !== authCheckIdRef.current) {
        return false;
      }
      setIsAuthenticated(false);
      setUser(null);
      return false;
    } finally {
      if (authCheckId === authCheckIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (pathname.startsWith("/auth")) {
      // Auth screens are public; skip session probing to avoid expected 401 noise.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets auth state when navigating to a public route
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
      // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the socket connection (external system) into user state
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
    resetChatEncryptionCaches();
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
