import axios from "axios";
import { ApiEndpoints } from "../endpoints";
import { apiClient } from "../httpClient";
import { DashboardStats, SuperAdminStats } from "@/types";

export const DashboardService = {
  async getStats(params?: {
    branchId?: string;
    throwOnError?: boolean;
    signal?: AbortSignal;
  }): Promise<DashboardStats> {
    try {
      const queryParams: any = {};
      if (
        params?.branchId &&
        params.branchId !== "ALL" &&
        params.branchId !== "br_001" &&
        params.branchId !== "main"
      ) {
        queryParams.branchId = params.branchId;
      }
      const res = await apiClient.get(ApiEndpoints.dashboardStats, {
        params: queryParams,
        signal: params?.signal,
      });
      return res.data?.data || res.data;
    } catch (err) {
      if (
        axios.isCancel(err) ||
        (err as any)?.code === "ERR_CANCELED" ||
        (err as any)?.name === "CanceledError"
      ) {
        throw err;
      }
      if (params?.throwOnError) {
        throw err;
      }
      return {
        totalSalesRevenue: "0.00",
        totalPaidCollected: "0.00",
        totalDueAmount: "0.00",
        totalExpenses: "0.00",
        netProfit: "0.00",
        totalItemsCount: 0,
        lowStockCount: 0,
        totalCustomersCount: 0,
        totalCustomerDue: "0.00",
        totalInvoicesCount: 0,
        todaySales: 0,
        todayOrders: 0,
        totalRevenue: 0,
        totalCustomers: 0,
        lowStockItems: 0,
        monthlyRevenue: 0,
        totalDueBalance: 0,
        recentSales: [],
        salesChartData: [],
      };
    }
  },

  async getSuperAdminStats(): Promise<SuperAdminStats> {
    try {
      const res = await apiClient.get(ApiEndpoints.superAdminDashboard);
      return res.data?.data || res.data;
    } catch {
      return {
        totalRegisteredShops: 0,
        totalManagersCount: 0,
        freeTierShopsCount: 0,
        premiumTierShopsCount: 0,
        pendingPaymentRequestsCount: 0,
        totalSubscriptionRevenue: "0",
        platformTotalItems: 0,
        platformTotalSales: 0,
        totalShops: 0,
        activeSubscriptions: 0,
        pendingVerifications: 0,
        totalPlatformRevenue: 0,
        monthlyGrowthRate: 0,
      };
    }
  },

  async getSalesReport(params?: {
    startDate?: string;
    endDate?: string;
    branchId?: string;
  }) {
    try {
      const queryParams: any = { ...params };
      if (
        queryParams.branchId &&
        (queryParams.branchId === "ALL" ||
          queryParams.branchId === "br_001" ||
          queryParams.branchId === "main")
      ) {
        delete queryParams.branchId;
      }
      const res = await apiClient.get(ApiEndpoints.reportsSales, {
        params: queryParams,
      });
      return res.data?.data || res.data;
    } catch {
      return {
        totalRevenue: 0,
        totalDiscount: 0,
        totalInvoices: 0,
        totalItemsSold: 0,
        topSellingItems: [],
        salesList: {
          data: [],
          meta: {
            total: 0,
            page: 1,
            limit: 10,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
      };
    }
  },
};
