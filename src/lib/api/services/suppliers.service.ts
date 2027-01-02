import { ApiEndpoints } from "../endpoints";
import { apiClient } from "../httpClient";
import { formatPurchaseOrder, formatSupplier } from "../normalizers/supplier";
import { PurchaseOrder, Supplier } from "@/types";

export const SuppliersService = {
  async getSuppliers(): Promise<Supplier[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.suppliers, { params: { limit: 100 } });
      const list = res.data?.data || res.data;
      if (Array.isArray(list)) {
        return list.map(formatSupplier);
      }
      return [];
    } catch {
      return [];
    }
  },

  async createSupplier(payload: Partial<Supplier>): Promise<Supplier> {
    try {
      const res = await apiClient.post(ApiEndpoints.suppliers, payload);
      return res.data?.data || res.data;
    } catch (error: any) {
      console.error("Failed to create supplier:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async getPurchaseOrders(): Promise<PurchaseOrder[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.purchaseOrders, { params: { limit: 100 } });
      const list = res.data?.data || res.data;
      if (Array.isArray(list)) {
        return list.map(formatPurchaseOrder);
      }
      return [];
    } catch {
      return [];
    }
  },

  async createPurchaseOrder(payload: any): Promise<PurchaseOrder> {
    try {
      const backendPayload = {
        supplierId: payload.supplierId,
        date: payload.date || new Date().toISOString(),
        totalAmount: Number(payload.totalAmount ?? payload.totalCost ?? 0),
        paidAmount: Number(payload.paidAmount ?? 0),
        status: payload.status || "received",
        note: payload.note || "",
        items: (payload.items || []).map((item: any) => ({
          itemId: item.itemId,
          name: item.name,
          quantity: Number(item.quantity ?? 1),
          buyPrice: Number(item.buyPrice ?? 0),
          totalPrice: Number(
            item.totalPrice ?? Number(item.quantity ?? 1) * Number(item.buyPrice ?? 0)
          ),
        })),
      };
      const res = await apiClient.post(ApiEndpoints.purchaseOrders, backendPayload);
      const raw = res.data?.data || res.data;
      return formatPurchaseOrder(raw);
    } catch (error: any) {
      console.error("Failed to create purchase order:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },
};
