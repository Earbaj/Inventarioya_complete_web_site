import axios from "axios";
import { ApiEndpoints } from "../endpoints";
import { apiClient } from "../httpClient";
import { normalizeInvoice } from "../normalizers/invoice";
import { toMoney, generateClientSaleId } from "@/lib/utils";
import { Invoice, PaginatedSalesResponse } from "@/types";

export const SalesService = {
  async getSales(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    branchId?: string;
    signal?: AbortSignal;
  }): Promise<PaginatedSalesResponse> {
    try {
      const isCustomBranch =
        params?.branchId &&
        params.branchId !== "ALL" &&
        params.branchId !== "br_001" &&
        params.branchId !== "main";
      const res = await apiClient.get(ApiEndpoints.sales, {
        params: {
          page: params?.page || 1,
          limit: params?.limit || 50,
          search: params?.search || undefined,
          status:
            params?.status && params.status !== "ALL"
              ? params.status.toLowerCase()
              : undefined,
          startDate: params?.startDate || undefined,
          endDate: params?.endDate || undefined,
          branchId: isCustomBranch ? params?.branchId : undefined,
        },
        signal: params?.signal,
      });

      const rawList =
        res.data?.data && Array.isArray(res.data.data)
          ? res.data.data
          : Array.isArray(res.data)
          ? res.data
          : [];

      const normalizedData = rawList.map(normalizeInvoice);

      const meta = res.data?.meta || {
        total: normalizedData.length,
        page: params?.page || 1,
        limit: params?.limit || 50,
        totalPages: Math.ceil(normalizedData.length / (params?.limit || 50)) || 1,
        hasNextPage: false,
        hasPrevPage: false,
      };

      return {
        data: normalizedData,
        meta,
      };
    } catch (err) {
      if (
        axios.isCancel(err) ||
        (err as any)?.code === "ERR_CANCELED" ||
        (err as any)?.name === "CanceledError"
      ) {
        throw err;
      }
      return {
        data: [],
        meta: {
          total: 0,
          page: 1,
          limit: params?.limit || 50,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      };
    }
  },

  async createSale(saleData: any): Promise<Invoice> {
    try {
      const clientSaleId: string = saleData.clientSaleId || generateClientSaleId();
      const formattedItems = (saleData.items || []).map((item: any) => ({
        itemId: item.itemId || item.productId || item.id,
        name: item.name || item.productName || "Item",
        quantity: toMoney(item.quantity || 1),
        unitPrice: toMoney(item.unitPrice ?? item.price ?? item.sellingPrice ?? 0),
      }));

      const payload = {
        clientSaleId,
        customerId: saleData.customerId || "walk-in",
        customerName: saleData.customerName || "Walk-in Customer",
        customerPhone: saleData.customerPhone || "",
        items: formattedItems,
        subtotal: toMoney(saleData.subtotal),
        discount: toMoney(saleData.discount),
        tax: toMoney(saleData.tax),
        grandTotal: toMoney(saleData.grandTotal),
        paidAmount: toMoney(saleData.paidAmount),
        dueAmount: toMoney(saleData.dueAmount),
        paymentMethod: saleData.paymentMethod || "CASH",
        cashierName: saleData.cashierName || "Active Cashier",
      };

      const res = await apiClient.post(ApiEndpoints.sales, payload, {
        headers: {
          "Idempotency-Key": clientSaleId,
        },
      });
      const data = res.data;
      return normalizeInvoice({ ...payload, ...data });
    } catch (error: any) {
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  getPrintInvoiceUrl(invoiceNumber: string): string {
    return ApiEndpoints.printInvoice(invoiceNumber);
  },
};
