import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import { TrashItem } from "@/types";

export const TrashService = {
  async getTrash(): Promise<TrashItem[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.trash, { params: { limit: 100 } });
      const rawList = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];
      return rawList.map((raw: any): TrashItem => {
        const entityType = String(raw.entityType || "item").toLowerCase();
        let name = raw.name || "";
        let details = raw.details || "";

        if (entityType === "sale") {
          name = name || raw.invoiceNumber || `Sale #${String(raw.id || "").slice(-6)}`;
          if (!details) {
            const parts = [
              raw.customerName ? `Customer: ${raw.customerName}` : null,
              raw.grandTotal !== undefined ? `Total: ৳${raw.grandTotal}` : null,
            ].filter(Boolean);
            details = parts.join(" • ");
          }
        } else if (entityType === "return") {
          name =
            name ||
            (raw.invoiceNumber
              ? `Return (${raw.invoiceNumber})`
              : `Return #${String(raw.id || "").slice(-6)}`);
          if (!details && raw.totalRefund !== undefined) {
            details = `Refund: ৳${raw.totalRefund}`;
          }
        } else if (entityType === "item" || entityType === "product") {
          name = name || `Item #${String(raw.id || "").slice(-6)}`;
          if (!details) {
            const parts = [
              raw.sku ? `SKU: ${raw.sku}` : null,
              raw.sellPrice !== undefined ? `Price: ৳${raw.sellPrice}` : null,
              raw.stockQuantity !== undefined ? `Stock: ${raw.stockQuantity}` : null,
            ].filter(Boolean);
            details = parts.join(" • ");
          }
        } else if (entityType === "customer") {
          name = name || `Customer #${String(raw.id || "").slice(-6)}`;
          if (!details) {
            const parts = [
              raw.phone ? `Phone: ${raw.phone}` : null,
              raw.closingBalance !== undefined ? `Balance: ৳${raw.closingBalance}` : null,
            ].filter(Boolean);
            details = parts.join(" • ");
          }
        } else if (entityType === "expense") {
          name = name || raw.title || `Expense #${String(raw.id || "").slice(-6)}`;
          if (!details) {
            const parts = [
              raw.category ? `Category: ${raw.category}` : null,
              raw.amount !== undefined ? `Amount: ৳${raw.amount}` : null,
            ].filter(Boolean);
            details = parts.join(" • ");
          }
        }

        return {
          ...raw,
          entityType,
          name: name || `${entityType} #${String(raw.id || "").slice(-6)}`,
          details: details || undefined,
          deletedAt: raw.deletedAt || new Date().toISOString(),
        };
      });
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to load recycle bin items."));
    }
  },

  async restoreItem(entityType: string, id: string): Promise<any> {
    try {
      const res = await apiClient.post(ApiEndpoints.trashRestore(entityType, id));
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, `Failed to restore ${entityType}.`));
    }
  },

  async permanentDelete(entityType: string, id: string): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.trashPermanent(entityType, id));
      return res.data;
    } catch (err: any) {
      throw new Error(
        extractApiErrorMessage(err, `Failed to permanently delete ${entityType}.`)
      );
    }
  },

  async emptyTrash(): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.trashEmpty);
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to empty recycle bin."));
    }
  },

  async cleanupAuditLogs(days: number = 90): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.auditLogsCleanup(days));
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to clean up audit logs."));
    }
  },
};
