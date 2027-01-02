import axios from "axios";
import { ApiEndpoints } from "../endpoints";
import { apiClient } from "../httpClient";
import {
  Customer,
  PaginatedCustomerLedgerResponse,
  PaginatedCustomersResponse,
  WhatsAppReminderResponse,
} from "@/types";

export const CustomerService = {
  async getCustomers(params?: {
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    signal?: AbortSignal;
  }): Promise<PaginatedCustomersResponse> {
    try {
      const res = await apiClient.get(ApiEndpoints.customers, {
        params: {
          search: params?.search || undefined,
          page: params?.page || 1,
          limit: params?.limit || 20,
          sortBy: params?.sortBy || "createdAt",
          sortOrder: params?.sortOrder || "desc",
        },
        signal: params?.signal,
      });

      if (res.data?.data && Array.isArray(res.data.data)) {
        return res.data;
      }
      return {
        data: Array.isArray(res.data) ? res.data : [],
        meta: res.data?.meta || {
          total: Array.isArray(res.data) ? res.data.length : 0,
          page: params?.page || 1,
          limit: params?.limit || 20,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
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
          limit: params?.limit || 20,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      };
    }
  },

  async getCustomerById(id: string): Promise<Customer> {
    try {
      const res = await apiClient.get(ApiEndpoints.customerById(id));
      return res.data?.data || res.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        const errMsg = error.response.data.message;
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async createCustomer(payload: {
    name: string;
    phone: string;
    address?: string;
    openingBalance?: number;
  }): Promise<Customer> {
    try {
      const res = await apiClient.post(ApiEndpoints.customers, {
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        address: payload.address?.trim() || "",
        openingBalance: Number(payload.openingBalance || 0),
      });
      return res.data?.data || res.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        const errMsg = error.response.data.message;
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async updateCustomer(
    id: string,
    payload: {
      name: string;
      phone: string;
      address?: string;
    }
  ): Promise<Customer> {
    try {
      const res = await apiClient.put(ApiEndpoints.customerById(id), {
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        address: payload.address?.trim() || "",
      });
      return res.data?.data || res.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        const errMsg = error.response.data.message;
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async deleteCustomer(id: string): Promise<{ message: string }> {
    try {
      const res = await apiClient.delete(ApiEndpoints.customerById(id));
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

  async getCustomerLedger(
    id: string,
    params?: {
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
    }
  ): Promise<PaginatedCustomerLedgerResponse> {
    try {
      const res = await apiClient.get(ApiEndpoints.customerLedger(id), {
        params: {
          startDate: params?.startDate || undefined,
          endDate: params?.endDate || undefined,
          page: params?.page || 1,
          limit: params?.limit || 20,
          sortBy: params?.sortBy || "date",
          sortOrder: params?.sortOrder || "asc",
        },
      });
      if (res.data?.data && Array.isArray(res.data.data)) {
        return res.data;
      }
      return {
        data: Array.isArray(res.data) ? res.data : [],
        meta: res.data?.meta || {
          total: Array.isArray(res.data) ? res.data.length : 0,
          page: params?.page || 1,
          limit: params?.limit || 20,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      };
    } catch (error: any) {
      if (error.response?.data?.message) {
        const errMsg = error.response.data.message;
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async getDueReminderLink(id: string): Promise<WhatsAppReminderResponse> {
    try {
      const res = await apiClient.get(ApiEndpoints.customerDueReminder(id));
      return res.data?.data || res.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        const errMsg = error.response.data.message;
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },
};
