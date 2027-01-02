import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import { Expense } from "@/types";

export const ExpensesService = {
  async getExpenses(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<Expense[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.expenses, {
        params: {
          limit: params?.limit || 100,
          page: params?.page || 1,
          search: params?.search,
        },
      });
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },

  async createExpense(payload: Partial<Expense>): Promise<Expense> {
    try {
      const res = await apiClient.post(ApiEndpoints.expenses, payload);
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to create expense."));
    }
  },

  async deleteExpense(id: string): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.expenseById(id));
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to delete expense."));
    }
  },
};
