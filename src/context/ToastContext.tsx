"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  durationMs: number;
}

export interface ToastContextType {
  showToast: (message: string, type?: ToastType, durationMs?: number) => string;
  dismissToast: (id: string) => void;
  success: (message: string, durationMs?: number) => string;
  error: (message: string, durationMs?: number) => string;
  warning: (message: string, durationMs?: number) => string;
  info: (message: string, durationMs?: number) => string;
}

const DEFAULT_DURATION_MS = 4000;
const ToastContext = createContext<ToastContextType | undefined>(undefined);

const TOAST_STYLES: Record<ToastType, { container: string; icon: React.ComponentType<{ className?: string }>; iconColor: string }> = {
  success: {
    container:
      "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/90 dark:border-emerald-500/40 dark:text-emerald-100",
    icon: CheckCircle2,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  error: {
    container:
      "bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/90 dark:border-rose-500/40 dark:text-rose-100",
    icon: AlertCircle,
    iconColor: "text-rose-600 dark:text-rose-400",
  },
  warning: {
    container:
      "bg-amber-50 border-amber-200 text-amber-950 dark:bg-amber-950/90 dark:border-amber-500/40 dark:text-amber-100",
    icon: AlertTriangle,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  info: {
    container:
      "bg-indigo-50 border-indigo-200 text-indigo-950 dark:bg-slate-900/95 dark:border-indigo-500/40 dark:text-slate-100",
    icon: Info,
    iconColor: "text-indigo-600 dark:text-indigo-400",
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const counterRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "info", durationMs: number = DEFAULT_DURATION_MS) => {
      const id = `toast-${Date.now()}-${++counterRef.current}`;
      const next: ToastItem = { id, type, message, durationMs };
      setToasts((prev) => [...prev.slice(-4), next]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    []
  );

  const success = useCallback((msg: string, ms?: number) => showToast(msg, "success", ms), [showToast]);
  const error = useCallback((msg: string, ms?: number) => showToast(msg, "error", ms ?? 5500), [showToast]);
  const warning = useCallback((msg: string, ms?: number) => showToast(msg, "warning", ms), [showToast]);
  const info = useCallback((msg: string, ms?: number) => showToast(msg, "info", ms), [showToast]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast, success, error, warning, info }),
    [showToast, dismissToast, success, error, warning, info]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none print:hidden"
        >
          {toasts.map((toast) => {
            const style = TOAST_STYLES[toast.type];
            const Icon = style.icon;
            return (
              <div
                key={toast.id}
                role={toast.type === "error" ? "alert" : "status"}
                className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg backdrop-blur-md text-xs font-medium transition-all ${style.container}`}
              >
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${style.iconColor}`} />
                <p className="flex-1 leading-relaxed break-words">{toast.message}</p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-0.5 rounded-md opacity-70 hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextType {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
