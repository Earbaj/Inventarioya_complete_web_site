"use client";

import Link from "next/link";
import {
  ShoppingCart,
  Store,
  Sparkles,
  Menu,
  Sun,
  Moon,
  Globe,
  RefreshCw,
} from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useBranch } from "@/context/BranchContext";

export function DashboardHeader({ title }: { title: string }) {
  const { toggle, isOpen } = useSidebar();
  const { isDark, toggleTheme } = useTheme();
  const { locale, toggleLocale, t } = useLanguage();
  const { role, tier } = useAuth();
  const { branches, activeBranchId, setActiveBranchId, isLoading: loadingBranches } = useBranch();

  const canAccessAi = role !== "manager" && tier !== "free";

  const handleBranchChange = (branchId: string) => {
    setActiveBranchId(branchId);
  };

  return (
    <header className="h-16 bg-slate-900/90 backdrop-blur border-b border-slate-800 px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 gap-2 sm:gap-4">
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          onClick={toggle}
          type="button"
          aria-label="Toggle side drawer"
          title={isOpen ? t("nav.hideSidebar") : t("nav.expandSidebar")}
          className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors shrink-0 flex items-center justify-center cursor-pointer shadow-sm active:scale-95"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-xs sm:text-base md:text-lg font-bold text-white tracking-tight truncate max-w-[110px] xs:max-w-[150px] sm:max-w-xs md:max-w-none">
          {title}
        </h1>
      </div>

      {/* Horizontally scrollable actions / options container on mobile & desktop */}
      <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar py-1 shrink min-w-0 pr-1">
        {/* Dynamic Branch Switcher - accessible across all screen sizes */}
        <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-800/80 px-2 sm:px-3 py-1.5 rounded-lg border border-slate-700/60 text-xs shrink-0">
          <Store className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          {loadingBranches ? (
            <span className="text-slate-400 text-xs flex items-center gap-1 shrink-0">
              <RefreshCw className="w-3 h-3 animate-spin text-indigo-400" />
              <span>Loading...</span>
            </span>
          ) : branches.length === 0 ? (
            <span className="text-slate-400 text-xs shrink-0">
              {t("header.flagshipBranch") || "Main Store"}
            </span>
          ) : (
            <select
              aria-label="Active Branch"
              value={activeBranchId}
              onChange={(e) => handleBranchChange(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none cursor-pointer text-xs max-w-[110px] sm:max-w-[170px] truncate"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                  {b.name} {b.isMainBranch ? "★" : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Quick POS Terminal Button */}
        <Link
          href="/dashboard/pos"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm shadow-emerald-600/30 transition-all shrink-0 whitespace-nowrap"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span>{t("header.quickPos")}</span>
        </Link>

        {/* AI Advisor Badge - hidden for managers and free tier */}
        {canAccessAi && (
          <Link
            href="/dashboard/ai-advisor"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-black dark:text-white bg-purple-100 hover:bg-purple-200 dark:bg-purple-500/20 dark:hover:bg-purple-500/30 border border-purple-300 dark:border-purple-500/30 rounded-lg transition-colors shrink-0 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
            <span className="text-black dark:text-white">{t("header.aiForecast")}</span>
          </Link>
        )}

        {/* Language Switcher Button */}
        <button
          onClick={toggleLocale}
          type="button"
          aria-label={t("header.switchLanguage")}
          title={t("header.switchLanguage")}
          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-all flex items-center gap-1 text-xs font-bold shrink-0 shadow-sm cursor-pointer whitespace-nowrap"
        >
          <Globe className="w-3.5 h-3.5 text-indigo-500" />
          <span>{locale === "bn" ? "EN" : "বাং"}</span>
        </button>

        {/* Theme Mode Toggle Button */}
        <button
          onClick={toggleTheme}
          type="button"
          aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          title={isDark ? "Switch to Light Mode (লাইট মোড)" : "Switch to Dark Mode (ডার্ক মোড)"}
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-all flex items-center justify-center shrink-0 shadow-sm cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-600 transition-transform hover:-rotate-12" />
          )}
        </button>
      </div>
    </header>
  );
}
