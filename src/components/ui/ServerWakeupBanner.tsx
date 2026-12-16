"use client";

import React, { useEffect, useState } from "react";
import { subscribeToColdStartBanner } from "@/lib/api/client";
import { useLanguage } from "@/context/LanguageContext";
import { Loader2, Server, X } from "lucide-react";

/**
 * Non-blocking Render cold-start notification banner.
 * Automatically appears if any API request exceeds 3 seconds while waking up the backend.
 */
export function ServerWakeupBanner() {
  const { txt } = useLanguage();
  const [isWakingUp, setIsWakingUp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    return subscribeToColdStartBanner((slow) => {
      setIsWakingUp(slow);
      if (!slow) {
        setDismissed(false);
      }
    });
  }, []);

  if (!isWakingUp || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] pointer-events-none px-4 w-full max-w-md flex justify-center print:hidden"
    >
      <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/95 border border-amber-500/40 text-amber-100 shadow-2xl shadow-amber-500/10 backdrop-blur-md text-xs font-medium">
        <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <Server className="w-3.5 h-3.5 text-amber-400 shrink-0 hidden sm:block" />
          <span className="leading-snug">
            {txt(
              "সার্ভার চালু হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...",
              "Server waking up, please wait..."
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          aria-label={txt("বন্ধ করুন", "Dismiss")}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
