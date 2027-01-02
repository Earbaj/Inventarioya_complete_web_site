import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import { Branch } from "@/types";

export const BranchesService = {
  async getBranches(): Promise<Branch[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.branches);
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },

  async createBranch(payload: Partial<Branch>): Promise<Branch> {
    try {
      const res = await apiClient.post(ApiEndpoints.branches, payload);
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to create branch."));
    }
  },
};
