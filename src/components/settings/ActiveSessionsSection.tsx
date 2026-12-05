"use client";

import { useState, useEffect, useCallback } from "react";
import { AuthService } from "@/lib/api/client";
import { clearAuthStorage } from "@/lib/api/authSession";
import { AuthSession } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { formatDate } from "@/lib/utils";
import {
  Monitor,
  Smartphone,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Clock,
  Globe,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";

/**
 * সক্রিয় ডিভাইস ও মাল্টি-সেশন ম্যানেজমেন্ট সেকশন (Active Devices / Sessions)
 * - GET /api/auth/sessions: চলমান লগইন ডিভাইসগুলোর তালিকা প্রদর্শন করে
 * - DELETE /api/auth/sessions/:sessionId: নির্দিষ্ট ডিভাইস রিমোটলি লগআউট করে
 * - POST /api/auth/logout-all: সকল ডিভাইস থেকে একসাথে লগআউট করে
 */
export function ActiveSessionsSection() {
  const { txt } = useLanguage();

  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [totalDevices, setTotalDevices] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState<boolean>(false);
  const [isLoggingOutAll, setIsLoggingOutAll] = useState<boolean>(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AuthService.getSessions();
      setSessions(res.sessions || []);
      setTotalDevices(res.totalActiveDevices ?? (res.sessions?.length || 0));
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          txt(
            "সক্রিয় ডিভাইসের তালিকা লোড করা যায়নি।",
            "Failed to load active sessions."
          )
      );
    } finally {
      setLoading(false);
    }
  }, [txt]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleRevokeSession = async (session: AuthSession) => {
    setRevokingId(session.id);
    setError("");
    setFeedback("");
    try {
      await AuthService.revokeSession(session.id);

      // If the user revoked their own active browser session, clear storage and go to login
      if (session.isCurrent) {
        clearAuthStorage();
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        return;
      }

      setSessions((prev) => {
        const next = prev.filter((item) => item.id !== session.id);
        setTotalDevices(next.length);
        return next;
      });
      setFeedback(
        txt(
          "নির্বাচিত ডিভাইসটি সফলভাবে লগআউট করা হয়েছে।",
          "Device session has been logged out successfully."
        )
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          txt(
            "ডিভাইসটি লগআউট করা সম্ভব হয়নি।",
            "Failed to revoke device session."
          )
      );
    } finally {
      setRevokingId(null);
    }
  };

  const handleLogoutAll = async () => {
    setIsLoggingOutAll(true);
    setError("");
    try {
      await AuthService.logoutAll();
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          txt(
            "সব ডিভাইস থেকে লগআউট করা সম্ভব হয়নি।",
            "Failed to log out from all devices."
          )
      );
      setIsLoggingOutAll(false);
      setConfirmLogoutAll(false);
    }
  };

  const renderDeviceIcon = (session: AuthSession) => {
    const label = `${session.platform || ""} ${session.deviceName || ""}`.toLowerCase();
    if (
      label.includes("android") ||
      label.includes("ios") ||
      label.includes("iphone") ||
      label.includes("mobile") ||
      label.includes("flutter")
    ) {
      return <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
    }
    if (label.includes("mac") || label.includes("windows") || label.includes("linux")) {
      return <Laptop className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
    }
    return <Monitor className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-lg transition-colors">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            {txt("সক্রিয় ডিভাইস ও লগইন সেশনসমূহ", "Active Devices & Login Sessions")}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {txt(
              "কোন কোন ব্রাউজার বা মোবাইল থেকে আপনার অ্যাকাউন্ট লগইন আছে তা দেখুন এবং প্রয়োজনে রিমোটলি লগআউট করুন।",
              "Manage browsers and devices currently signed in to your account and revoke access remotely."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-semibold border border-slate-200 dark:border-slate-700">
            {totalDevices} {txt("টি ডিভাইস", totalDevices === 1 ? "Device" : "Devices")}
          </span>
          <button
            type="button"
            onClick={fetchSessions}
            disabled={loading}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
            title={txt("তালিকা রিফ্রেশ করুন", "Refresh sessions")}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Feedback & Error Alerts */}
      {feedback && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchSessions}
            className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-semibold shrink-0 cursor-pointer"
          >
            {txt("পুনরায় চেষ্টা", "Retry")}
          </button>
        </div>
      )}

      {/* Sessions List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-dashed border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {txt("কোনো সক্রিয় সেশন পাওয়া যায়নি।", "No active sessions found.")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                session.isCurrent
                  ? "bg-indigo-600/5 dark:bg-indigo-500/10 border-indigo-500/40"
                  : "bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  {renderDeviceIcon(session)}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {session.deviceName || txt("অজানা ডিভাইস", "Unknown Device")}
                    </p>
                    {session.isCurrent && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                        {txt("বর্তমান ডিভাইস", "This Device")}
                      </span>
                    )}
                    {session.platform && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono uppercase">
                        {session.platform}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                    {session.ipAddress && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Globe className="w-3 h-3 text-slate-400" />
                        {session.ipAddress}
                      </span>
                    )}
                    {(session.lastUsedAt || session.createdAt) && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {txt("সর্বশেষ সক্রিয়:", "Last active:")}{" "}
                        {formatDate(session.lastUsedAt || session.createdAt)}
                      </span>
                    )}
                    {session.expiresAt && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        ({txt("মেয়াদ:", "Expires:")} {formatDate(session.expiresAt)})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleRevokeSession(session)}
                disabled={revokingId === session.id || isLoggingOutAll}
                className="self-end sm:self-center px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-600 dark:text-rose-400 border border-rose-500/25 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                {revokingId === session.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>
                  {session.isCurrent
                    ? txt("সেশন লগআউট", "Sign Out")
                    : txt("রিমোট লগআউট", "Revoke")}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Logout All Devices Footer */}
      <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {txt(
            "অন্য কোথাও লগইন ভুলে গেলে বা নিরাপত্তার প্রয়োজনে সব ডিভাইস থেকে একসাথে সাইন আউট করুন।",
            "Signed in on a shared terminal? End all active sessions across every device immediately."
          )}
        </p>

        {confirmLogoutAll ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmLogoutAll(false)}
              disabled={isLoggingOutAll}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
            >
              {txt("বাতিল", "Cancel")}
            </button>
            <button
              type="button"
              onClick={handleLogoutAll}
              disabled={isLoggingOutAll}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer"
            >
              {isLoggingOutAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>{txt("নিশ্চিত করুন", "Confirm Logout All")}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmLogoutAll(true)}
            disabled={isLoggingOutAll || sessions.length === 0}
            className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{txt("সকল ডিভাইস থেকে লগআউট", "Logout All Devices")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
