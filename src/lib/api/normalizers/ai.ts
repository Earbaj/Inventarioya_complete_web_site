import { AIQuotaStatus } from "@/types";

export function normalizeAiQuota(rawQuota: any): AIQuotaStatus | undefined {
  if (!rawQuota || typeof rawQuota !== "object") return undefined;
  const monthlyLimit = Number(rawQuota.monthlyLimit ?? rawQuota.limit ?? 1);
  const usedThisMonth = Number(rawQuota.usedThisMonth ?? rawQuota.used ?? 0);
  const remainingThisMonth = Number(
    rawQuota.remainingThisMonth ?? rawQuota.remaining ?? Math.max(0, monthlyLimit - usedThisMonth)
  );
  return {
    shopId: rawQuota.shopId || "",
    subscriptionTier: rawQuota.subscriptionTier,
    monthlyLimit,
    usedThisMonth,
    remainingThisMonth,
    isLimitReached: Boolean(rawQuota.isLimitReached ?? usedThisMonth >= monthlyLimit),
    resetsAt: rawQuota.resetsAt || new Date(Date.now() + 30 * 86400000).toISOString(),
  };
}
