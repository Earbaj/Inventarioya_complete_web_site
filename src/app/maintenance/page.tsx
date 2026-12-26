"use client";

import { useEffect, useState } from "react";
import { Boxes, Wrench, Clock, RefreshCw, Globe, Sun, Moon } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

const AUTO_RECHECK_SECONDS = 30;

export default function MaintenancePage() {
  const { locale, toggleLocale, txt } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const [countdown, setCountdown] = useState(AUTO_RECHECK_SECONDS);

  const customMessage = process.env.NEXT_PUBLIC_MAINTENANCE_MESSAGE?.trim();
  const customEta = process.env.NEXT_PUBLIC_MAINTENANCE_ETA?.trim();

  const handleCheckAgain = () => {
    if (typeof window !== "undefined") {
      window.location.href = "/";
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (typeof window !== "undefined") {
            window.location.href = "/";
          }
          return AUTO_RECHECK_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden transition-colors">
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-amber-500/10 dark:bg-amber-500/15 blur-[120px] rounded-full pointer-events-none" />

      {/* Top Controls: Language & Theme Switchers */}
      <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
        <button
          onClick={toggleLocale}
          type="button"
          aria-label="Switch Language"
          title={locale === "bn" ? "Switch to English" : "বাংলায় পরিবর্তন করুন"}
          className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white shadow-sm flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{locale === "bn" ? "English" : "বাংলা"}</span>
        </button>

        <button
          onClick={toggleTheme}
          type="button"
          aria-label="Toggle Theme"
          title={isDark ? "Light Mode" : "Dark Mode"}
          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-600" />
          )}
        </button>
      </div>

      <div className="w-full max-w-lg relative z-10 text-center">
        {/* Brand Header */}
        <div className="inline-flex items-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Boxes className="w-6 h-6 text-white" />
          </div>
          <span className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Inventarioya
          </span>
        </div>

        {/* Maintenance Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/10">
            <Wrench className="w-8 h-8 animate-pulse" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[11px] font-bold tracking-wide uppercase">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>{txt("নির্ধারিত মেইনটেন্যান্স", "Scheduled Maintenance")}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {txt(
              "আমরা শীঘ্রই ফিরে আসছি!",
              "We'll Be Back Shortly!"
            )}
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
            {customMessage ||
              txt(
                "সিস্টেম আরও দ্রুত, নিরাপদ ও উন্নত করতে বর্তমানে জরুরি আপগ্রেড ও রক্ষণাবেক্ষণের কাজ চলছে। আপনার ধৈর্যের জন্য ধন্যবাদ।",
                "We are currently performing scheduled upgrades and maintenance to make Inventarioya faster, safer, and more reliable. Thank you for your patience."
              )}
          </p>

          {customEta && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {txt(`আনুমানিক সময়: ${customEta}`, `Estimated time: ${customEta}`)}
              </span>
            </div>
          )}

          <div className="pt-3 space-y-3">
            <button
              type="button"
              onClick={handleCheckAgain}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{txt("আবার চেষ্টা করুন", "Check Again")}</span>
            </button>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {txt(
                `${countdown} সেকেন্ড পর স্বয়ংক্রিয়ভাবে পুনরায় যাচাই করা হবে...`,
                `Automatically checking again in ${countdown}s...`
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
