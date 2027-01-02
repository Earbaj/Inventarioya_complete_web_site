"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BranchesService } from "@/lib/api/client";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { Branch } from "@/types";

const BRANCH_STORAGE_KEY = "selected_branch_id";

export interface BranchContextType {
  branches: Branch[];
  activeBranchId: string;
  setActiveBranchId: (branchId: string) => void;
  refreshBranches: () => Promise<void>;
  isLoading: boolean;
}

const BranchContext = createContext<BranchContextType | undefined>(undefined);

function safeReadBranchId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(BRANCH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function safeWriteBranchId(branchId: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BRANCH_STORAGE_KEY, branchId);
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, role } = useAuth();
  const { t } = useLanguage();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeBranchId, setActiveBranchIdState] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const mountedRef = useRef(true);
  const reqSeqRef = useRef(0);
  const mainLabelRef = useRef(t("header.flagshipBranch") || "Main Branch");
  mainLabelRef.current = t("header.flagshipBranch") || "Main Branch";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const canLoadBranches = isAuthenticated && role !== "superadmin";

  const refreshBranches = useCallback(async () => {
    if (!canLoadBranches) {
      setBranches([]);
      setActiveBranchIdState("");
      setIsLoading(false);
      return;
    }

    const reqSeq = ++reqSeqRef.current;
    setIsLoading(true);
    try {
      const data = await BranchesService.getBranches();
      if (!mountedRef.current || reqSeq !== reqSeqRef.current) return;

      let list = Array.isArray(data) ? [...data] : [];
      const hasMain = list.some((b) => b.isMainBranch || b.id === "br_001" || b.id === "main");
      if (!hasMain) {
        const defaultMain: Branch = {
          id: "br_001",
          name: mainLabelRef.current,
          address: "",
          phone: "",
          isMainBranch: true,
        };
        list = [defaultMain, ...list];
      }

      setBranches(list);

      const savedBranch = safeReadBranchId();
      if (savedBranch && list.some((b) => b.id === savedBranch)) {
        setActiveBranchIdState(savedBranch);
      } else if (list.length > 0) {
        const main = list.find((b) => b.isMainBranch) || list[0];
        setActiveBranchIdState(main.id);
        safeWriteBranchId(main.id);
      }
    } catch (err) {
      console.error("Failed to load branches:", err);
    } finally {
      if (mountedRef.current && reqSeq === reqSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [canLoadBranches]);

  useEffect(() => {
    void refreshBranches();
  }, [refreshBranches]);

  const setActiveBranchId = useCallback((branchId: string) => {
    setActiveBranchIdState(branchId);
    safeWriteBranchId(branchId);
    if (typeof window !== "undefined") {
      // Keep custom event for backward compatibility with existing pages/hooks
      window.dispatchEvent(new CustomEvent("branchChanged", { detail: { branchId } }));
    }
  }, []);

  // Stay compatible with existing branchCreated / branchesUpdated DOM events
  useEffect(() => {
    if (typeof window === "undefined" || !canLoadBranches) return;

    const handleBranchCreated = (e: Event) => {
      void refreshBranches();
      const custom = e as CustomEvent<{ branchId?: string }>;
      if (custom?.detail?.branchId) {
        setActiveBranchIdState(custom.detail.branchId);
        safeWriteBranchId(custom.detail.branchId);
      }
    };

    const handleBranchesUpdated = () => {
      void refreshBranches();
    };

    window.addEventListener("branchCreated", handleBranchCreated);
    window.addEventListener("branchesUpdated", handleBranchesUpdated);
    return () => {
      window.removeEventListener("branchCreated", handleBranchCreated);
      window.removeEventListener("branchesUpdated", handleBranchesUpdated);
    };
  }, [canLoadBranches, refreshBranches]);

  const value = useMemo(
    () => ({
      branches,
      activeBranchId,
      setActiveBranchId,
      refreshBranches,
      isLoading,
    }),
    [branches, activeBranchId, setActiveBranchId, refreshBranches, isLoading]
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch(): BranchContextType {
  const ctx = useContext(BranchContext);
  if (!ctx) {
    throw new Error("useBranch must be used within a BranchProvider");
  }
  return ctx;
}
