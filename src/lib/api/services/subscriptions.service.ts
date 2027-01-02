import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import { normalizePaymentSubmission } from "../normalizers/payment";
import {
  ManualPaymentSubmission,
  PaymentInfo,
  Shop,
  SubscriptionPackage,
} from "@/types";

export const SubscriptionsService = {
  async getPackages(): Promise<SubscriptionPackage[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.subscriptionPackages);
      const rawList = res.data?.data || res.data || [];
      if (Array.isArray(rawList)) {
        return rawList.map((p: any) => {
          let features: string[] = Array.isArray(p.features) ? p.features : [];

          if (features.length === 0) {
            if (p.limits) {
              features.push(
                p.limits.customers === "unlimited"
                  ? "Unlimited Customers (আনলিমিটেড কাস্টমার)"
                  : `Max ${p.limits.customers} Active Customer`
              );
              features.push(
                p.limits.managers === "unlimited"
                  ? "Unlimited Staff & Managers"
                  : `Max ${p.limits.managers} Manager/Staff`
              );
              features.push(
                p.limits.items === "unlimited"
                  ? "Unlimited Products & Inventory"
                  : `Max ${p.limits.items} Inventory Items`
              );
              features.push(
                p.limits.sales === "unlimited"
                  ? "Unlimited POS Sales Invoices"
                  : `Max ${p.limits.sales} Sales Invoices`
              );
            }
            if (p.durationDays && p.durationDays > 0) {
              features.push(`${p.durationDays} Days All-Access Validity`);
            }
            if (p.price > 0) {
              features.push("Multi-Branch Cloud Access");
              features.push("Thermal Receipt & Invoice Printing");
              features.push("Automated Cloud Database Backup");
              features.push("Priority WhatsApp Support");
            } else {
              features.push("Basic POS & Thermal Printing");
              features.push("Community Support");
            }
          }

          const billingPeriod =
            p.billingPeriod ||
            (p.durationDays === 365 || p.id?.includes("yearly")
              ? "yearly"
              : p.durationDays === 30 || p.id?.includes("monthly")
              ? "monthly"
              : "starter");

          const rawLimits = p.limits || undefined;
          const normalizeLimitVal = (val: unknown, fallback: number | string) =>
            val === "unlimited" || typeof val === "number" ? val : fallback;

          return {
            id: p.id,
            name: p.name,
            nameBn: p.nameBn || p.name,
            price: Number(p.price || 0),
            currency: p.currency || "BDT",
            durationDays: Number(
              p.durationDays || (p.durationMonths ? p.durationMonths * 30 : 30)
            ),
            billingPeriod,
            description: p.description,
            limits: rawLimits,
            features,
            featuresBn: Array.isArray(p.featuresBn) ? p.featuresBn : undefined,
            isPopular: Boolean(p.isPopular),
            maxBranches:
              p.maxBranches !== undefined
                ? p.maxBranches
                : p.price > 0
                ? "unlimited"
                : 1,
            maxStaff:
              p.maxStaff !== undefined
                ? p.maxStaff
                : normalizeLimitVal(rawLimits?.managers, p.price > 0 ? "unlimited" : 1),
            maxProducts:
              p.maxProducts ??
              normalizeLimitVal(rawLimits?.items ?? rawLimits?.products, p.price > 0 ? "unlimited" : 5),
            maxInvoicesPerMonth:
              p.maxInvoicesPerMonth ??
              normalizeLimitVal(rawLimits?.sales ?? rawLimits?.invoices, p.price > 0 ? "unlimited" : 5),
            maxStaffAccounts:
              p.maxStaffAccounts ??
              normalizeLimitVal(rawLimits?.managers, p.price > 0 ? "unlimited" : 1),
            hasAIFeatures: p.hasAIFeatures ?? p.price > 0,
          };
        });
      }
      return [];
    } catch {
      return [];
    }
  },

  async getPaymentInfo(): Promise<PaymentInfo> {
    try {
      const res = await apiClient.get(ApiEndpoints.paymentInfo);
      return res.data?.data || res.data || ({} as PaymentInfo);
    } catch {
      return {} as PaymentInfo;
    }
  },

  async submitManualPayment(payload: ManualPaymentSubmission): Promise<any> {
    try {
      const res = await apiClient.post(ApiEndpoints.submitManualPayment, payload);
      return res.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        const errMsg = error.response.data.message;
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async getMyPayments(): Promise<ManualPaymentSubmission[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.myPayments, { params: { limit: 100 } });
      const rawList = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];
      return rawList.map((item: any) => normalizePaymentSubmission(item));
    } catch {
      return [];
    }
  },

  // SuperAdmin Endpoints
  async getPendingPayments(): Promise<ManualPaymentSubmission[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.pendingPayments, { params: { limit: 100 } });
      const rawList = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];
      return rawList.map((item: any) => normalizePaymentSubmission(item));
    } catch {
      return [];
    }
  },

  async approvePayment(id: string): Promise<any> {
    try {
      const res = await apiClient.patch(ApiEndpoints.approvePayment(id));
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to approve payment."));
    }
  },

  async rejectPayment(id: string, reason: string): Promise<any> {
    const cleanReason = (reason || "").trim();
    if (!cleanReason) {
      throw new Error("A rejection reason is required.");
    }
    try {
      const res = await apiClient.patch(ApiEndpoints.rejectPayment(id), {
        reason: cleanReason,
      });
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to reject payment."));
    }
  },

  async getAdminShops(): Promise<Shop[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.adminShops, { params: { limit: 100 } });
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },

  async deleteAdminShop(id: string): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.adminShopDelete(id));
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to delete shop"));
    }
  },

  async getSystemHealth(): Promise<any> {
    try {
      const res = await apiClient.get(ApiEndpoints.adminSystemHealth);
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to load system health telemetry."));
    }
  },

  async exportShopBackup(id: string): Promise<any> {
    const res = await apiClient.get(ApiEndpoints.adminShopExportBackup(id));
    return res.data;
  },

  async restoreShopBackup(id: string, backupData: any): Promise<any> {
    const res = await apiClient.post(ApiEndpoints.adminShopRestoreBackup(id), backupData);
    return res.data;
  },
};
