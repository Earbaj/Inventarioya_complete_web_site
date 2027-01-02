"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AuthService } from "@/lib/api/client";
import type { User } from "@/types";

export interface AuthContextType {
  user: User | null;
  role: string;
  tier: string;
  isAuthenticated: boolean;
  isLoading: boolean;
  refreshUser: () => Promise<User | null>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  logout: () => Promise<void> | void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function syncAuthCookie(token: string) {
  if (typeof document === "undefined") return;
  if (!document.cookie.includes("inventarioya_auth_token=")) {
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `inventarioya_auth_token=${token}; path=/; max-age=604800; SameSite=Lax${secureAttr}`;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUserState] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const mountedRef = useRef(true);
  const hasSyncedMeForTokenRef = useRef<string | null>(null);
  const loggingOutRef = useRef(false);
  const syncSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    if (loggingOutRef.current) return null;
    const token = AuthService.getToken();
    if (!token) {
      if (mountedRef.current) {
        setUserState(null);
        setIsAuthenticated(false);
        setIsLoading(false);
      }
      return null;
    }

    const reqSeq = ++syncSeqRef.current;
    try {
      const freshUser = await AuthService.getMe();
      if (!mountedRef.current || loggingOutRef.current || reqSeq !== syncSeqRef.current) {
        return null;
      }
      if (!freshUser) return null;

      let mergedUser: User | null = null;
      setUserState((prev) => {
        mergedUser = prev
          ? {
              ...prev,
              ...freshUser,
              shopName: freshUser.shopName || freshUser.name || prev.shopName,
            }
          : freshUser;
        return mergedUser;
      });
      setIsAuthenticated(true);
      return mergedUser || freshUser;
    } catch {
      return null;
    } finally {
      if (mountedRef.current && reqSeq === syncSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const hydrateFromStorage = useCallback(() => {
    if (loggingOutRef.current) return;
    const token = AuthService.getToken();
    const cachedUser = AuthService.getCurrentUser();

    if (!token || !cachedUser) {
      hasSyncedMeForTokenRef.current = null;
      setUserState(null);
      setIsAuthenticated(false);
      setIsLoading(false);
      return;
    }

    syncAuthCookie(token);
    setUserState((prev) => prev || cachedUser);
    setIsAuthenticated(true);
    setIsLoading(false);

    if (hasSyncedMeForTokenRef.current !== token) {
      hasSyncedMeForTokenRef.current = token;
      void refreshUser();
    }
  }, [refreshUser]);

  // Re-check storage across client-side navigations (e.g. /login -> /dashboard)
  useEffect(() => {
    hydrateFromStorage();
  }, [pathname, hydrateFromStorage]);

  // Keep auth state synchronized across browser tabs & profile updates dispatching "storage"
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = () => {
      if (loggingOutRef.current) return;
      const token = AuthService.getToken();
      const cachedUser = AuthService.getCurrentUser();
      if (!token || !cachedUser) {
        hasSyncedMeForTokenRef.current = null;
        setUserState(null);
        setIsAuthenticated(false);
        return;
      }
      setUserState(cachedUser);
      setIsAuthenticated(true);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setUser: React.Dispatch<React.SetStateAction<User | null>> = useCallback((updater) => {
    setUserState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (next) {
        setIsAuthenticated(true);
      }
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    loggingOutRef.current = true;
    syncSeqRef.current++;
    hasSyncedMeForTokenRef.current = null;
    setUserState(null);
    setIsAuthenticated(false);
    setIsLoading(false);
    try {
      await AuthService.logout();
    } finally {
      loggingOutRef.current = false;
    }
  }, []);

  const role = (user?.role || "").toLowerCase();
  const tier = (user?.subscriptionTier || "free").toLowerCase();

  const value = useMemo(
    () => ({
      user,
      role,
      tier,
      isAuthenticated,
      isLoading,
      refreshUser,
      setUser,
      logout,
    }),
    [user, role, tier, isAuthenticated, isLoading, refreshUser, setUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
