"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import {
  subscribeToServerStatus,
  checkServerHealth,
  reportOfflineStatus,
  ServerStatusState,
} from "@/lib/api/serverStatus";
import { useLanguage } from "@/context/LanguageContext";
import {
  Wrench,
  Server,
  WifiOff,
  RefreshCw,
  ShoppingCart,
  CheckCircle2,
  Clock,
} from "lucide-react";

const POLL_BACKOFF_SECONDS = [10, 15, 20, 30];

export function ServerMaintenanceOverlay() {
  const pathname = usePathname();
  const { txt } = useLanguage();

  const [status, setStatus] = useState<ServerStatusState>({
    mode: "online",
    updatedAt: 0,
  });
  const [countdown, setCountdown] = useState<number>(POLL_BACKOFF_SECONDS[0]);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [justRecovered, setJustRecovered] = useState<boolean>(false);

  const prevModeRef = useRef<ServerStatusState["mode"]>("online");
  const attemptRef = useRef<number>(0);
  const isCheckingRef = useRef<boolean>(false);
  const recoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToServerStatus((next) => {
      const prev = prevModeRef.current;
      prevModeRef.current = next.mode;
      setStatus(next);

      if (prev !== "online" && next.mode === "online") {
        attemptRef.current = 0;
        setCountdown(POLL_BACKOFF_SECONDS[0]);
        setJustRecovered(true);
        if (recoveryTimerRef.current) clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = setTimeout(() => setJustRecovered(false), 3000);
      } else if (prev === "online" && next.mode !== "online") {
        attemptRef.current = 0;
        setCountdown(POLL_BACKOFF_SECONDS[0]);
      }
    });

    const handleOffline = () => reportOfflineStatus(true);
    const handleOnline = () => {
      attemptRef.current = 0;
      setCountdown(POLL_BACKOFF_SECONDS[0]);
      void checkServerHealth();
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      unsubscribe();
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (recoveryTimerRef.current) clearTimeout(recoveryTimerRef.current);
    };
  }, []);

  const runHealthCheck = useCallback(async (isManual: boolean = false) => {
    if (isCheckingRef.current) return;
    isCheckingRef.current = true;
    setIsChecking(true);

    if (isManual) {
      attemptRef.current = 0;
    }

    try {
      const ok = await checkServerHealth();
      if (!ok) {
        const nextIdx = Math.min(attemptRef.current + 1, POLL_BACKOFF_SECONDS.length - 1);
        attemptRef.current = nextIdx;
        setCountdown(POLL_BACKOFF_SECONDS[nextIdx]);
      }
    } finally {
      isCheckingRef.current = false;
      setIsChecking(false);
    }
  }, []);

  // Auto-poll countdown while in maintenance / deploying mode (paused when user is offline)
  useEffect(() => {
    if (
      pathname === "/maintenance" ||
      status.mode === "online" ||
      status.mode === "offline"
    ) {
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void runHealthCheck(false);
          return POLL_BACKOFF_SECONDS[
            Math.min(attemptRef.current, POLL_BACKOFF_SECONDS.length - 1)
          ];
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [status.mode, pathname, runHealthCheck]);

  // Never render overlay on the standalone planned maintenance page
  if (pathname === "/maintenance") {
    return null;
  }

  // Non-blocking green toast when server comes back online
  if (status.mode === "online") {
    if (!justRecovered) return null;
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] px-4 w-full max-w-sm flex justify-center pointer-events-none print:hidden"
      >
        <div className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-emerald-950/95 border border-emerald-500/40 text-emerald-200 shadow-2xl backdrop-blur-md text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            {txt("সার্ভার আবার সচল হয়েছে!", "Server is back online!")}
          </span>
        </div>
      </div>
    );
  }

  const isOffline = status.mode === "offline";
  const isMaintenance = status.mode === "maintenance";
  const isPosPage = pathname?.startsWith("/dashboard/pos");

  const badgeText = isOffline
    ? txt("ইন্টারনেট সংযোগ বিচ্ছিন্ন", "YOU ARE OFFLINE")
    : isMaintenance
    ? txt("নির্ধারিত মেইনটেন্যান্স চলছে", "SCHEDULED MAINTENANCE")
    : txt("সিস্টেম আপডেট / ডিপ্লয় চলছে", "UPDATING / DEPLOYING");

  const titleText = isOffline
    ? txt("আপনার ইন্টারনেট সংযোগ নেই", "No Internet Connection")
    : isMaintenance
    ? txt("সাময়িক রক্ষণাবেক্ষণ চলছে", "Under Temporary Maintenance")
    : txt("সার্ভার আপডেট হচ্ছে...", "Updating Server...");

  const defaultDesc = isOffline
    ? txt(
        "অনুগ্রহ করে আপনার ওয়াইফাই বা মোবাইল ডেটা সংযোগ পরীক্ষা করুন। সংযোগ ফিরলেই কাজ চালিয়ে যেতে পারবেন।",
        "Please check your Wi-Fi or mobile data connection. You can continue once you are back online."
      )
    : isMaintenance
    ? txt(
        "সেবা আরও উন্নত করার জন্য সার্ভারের রক্ষণাবেক্ষণের কাজ চলছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।",
        "We are performing maintenance to improve your experience. Please wait a moment while we complete the update."
      )
    : txt(
        "API ডিপ্লয় বা সার্ভার রিস্টার্ট চলছে। সাধারণত ১–৩ মিনিটের মধ্যে সবকিছু স্বয়ংক্রিয়ভাবে স্বাভাবিক হয়ে যাবে।",
        "An API deployment or server restart is in progress. Everything should automatically return within 1–3 minutes."
      );

  const badgeClass = isOffline
    ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
    : isMaintenance
    ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
    : "bg-indigo-500/15 border-indigo-500/30 text-indigo-300";

  const iconWrapClass = isOffline
    ? "bg-rose-500/15 border-rose-500/30 text-rose-400"
    : isMaintenance
    ? "bg-amber-500/15 border-amber-500/30 text-amber-400"
    : "bg-indigo-500/15 border-indigo-500/30 text-indigo-400";

  const Icon = isOffline ? WifiOff : isMaintenance ? Wrench : Server;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-live="assertive"
      className="fixed inset-0 z-[200] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 print:hidden"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 text-center space-y-5">
        <div
          className={`w-16 h-16 rounded-2xl border mx-auto flex items-center justify-center shadow-lg ${iconWrapClass}`}
        >
          <Icon className={`w-8 h-8 ${isOffline ? "" : "animate-pulse"}`} />
        </div>

        <div className="space-y-2.5">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold tracking-wide ${badgeClass}`}
          >
            <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
            <span>{badgeText}</span>
          </div>

          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {titleText}
          </h2>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {status.message || defaultDesc}
          </p>

          {typeof status.estimatedMinutes === "number" && status.estimatedMinutes > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {txt(
                  `আনুমানিক সময়: ${status.estimatedMinutes} মিনিট`,
                  `Estimated time: ${status.estimatedMinutes} min`
                )}
              </span>
            </div>
          )}
        </div>

        {isPosPage && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 flex items-start gap-2.5 text-left text-xs text-emerald-700 dark:text-emerald-300">
            <ShoppingCart className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
            <span className="leading-snug font-medium">
              {txt(
                "আপনার POS কার্টের পণ্যগুলো সুরক্ষিত আছে—সার্ভার ফিরলেই বিল সম্পন্ন করতে পারবেন।",
                "Your POS cart items are safely preserved—you can complete checkout once the server returns."
              )}
            </span>
          </div>
        )}

        <div className="space-y-3 pt-1">
          {!isOffline && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {isChecking
                ? txt("সার্ভারের অবস্থা যাচাই করা হচ্ছে...", "Checking server status...")
                : txt(
                    `পরবর্তী অটো-চেক: ${countdown} সেকেন্ড পর...`,
                    `Next automatic check in ${countdown}s...`
                  )}
            </p>
          )}

          <button
            type="button"
            onClick={() => void runHealthCheck(true)}
            disabled={isChecking}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`} />
            <span>
              {isChecking
                ? txt("চেক করা হচ্ছে...", "Checking...")
                : txt("এখনই আবার চেষ্টা করুন", "Retry Now")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
