import axios from "axios";
import { ApiEndpoints } from "../endpoints";
import { apiClient } from "../httpClient";
import { toMoney } from "@/lib/domain/money";
import { ProcessReturnPayload, ReturnRecord } from "@/types";

export const ReturnsService = {
  async processReturn(payload: ProcessReturnPayload): Promise<ReturnRecord> {
    try {
      const res = await apiClient.post(ApiEndpoints.returns, payload);
      const data = res.data?.data || res.data;
      return {
        id: data.id || "ret_" + Date.now(),
        customerId: data.customerId,
        saleId: data.saleId,
        invoiceNumber: data.invoiceNumber,
        originalGrandTotal: data.originalGrandTotal,
        totalRefunded: data.totalRefunded,
        netGrandTotal: data.netGrandTotal,
        returnedItems: (data.returnedItems || []).map((it: any) => ({
          itemId: it.itemId,
          name: it.name,
          quantity: toMoney(it.quantity || 1),
          refundAmountPerUnit: it.refundAmountPerUnit,
          refundAmount: it.refundAmount,
        })),
        totalRefund: toMoney(data.totalRefund ?? data.totalRefundAmount),
        totalRefundAmount: toMoney(data.totalRefundAmount ?? data.totalRefund),
        dueReduced: data.dueReduced ?? data.dueAdjusted,
        dueAdjusted: data.dueAdjusted ?? data.dueReduced,
        cashRefund: data.cashRefund ?? data.cashPayout,
        cashPayout: data.cashPayout ?? data.cashRefund,
        remainingDue: data.remainingDue,
        refundMethod: data.refundMethod || payload.refundMethod || "cash",
        date: data.date || new Date().toISOString(),
        processedBy: data.processedBy,
      };
    } catch (error: any) {
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async getReturns(params?: {
    page?: number;
    limit?: number;
    search?: string;
    startDate?: string;
    endDate?: string;
    signal?: AbortSignal;
  }): Promise<{ data: ReturnRecord[]; meta: any }> {
    try {
      const { signal, ...queryParams } = params || {};
      const res = await apiClient.get(ApiEndpoints.returns, {
        params: queryParams,
        signal,
      });
      const rawData = res.data;
      const list = rawData?.data || (Array.isArray(rawData) ? rawData : []);
      const meta = rawData?.meta || {
        total: list.length,
        page: params?.page || 1,
        limit: params?.limit || 10,
        totalPages: 1,
      };
      return {
        data: list.map((r: any) => ({
          id: r.id,
          customerId: r.customerId,
          saleId: r.saleId,
          invoiceNumber: r.invoiceNumber,
          returnedItems: (r.returnedItems || []).map((it: any) => ({
            itemId: it.itemId,
            name: it.name,
            quantity: toMoney(it.quantity || 1),
            refundAmountPerUnit: it.refundAmountPerUnit,
            refundAmount: it.refundAmount,
          })),
          totalRefund: toMoney(r.totalRefund ?? r.totalRefundAmount),
          totalRefundAmount: toMoney(r.totalRefundAmount ?? r.totalRefund),
          dueReduced: r.dueReduced ?? r.dueAdjusted,
          dueAdjusted: r.dueAdjusted ?? r.dueReduced,
          cashRefund: r.cashRefund ?? r.cashPayout,
          cashPayout: r.cashPayout ?? r.cashRefund,
          remainingDue: r.remainingDue,
          refundMethod: r.refundMethod || "cash",
          date: r.date || r.createdAt || new Date().toISOString(),
          processedBy: r.processedBy,
        })),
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
          page: params?.page || 1,
          limit: params?.limit || 50,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      };
    }
  },
};
