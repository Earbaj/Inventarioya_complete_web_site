import { ApiEndpoints } from "../endpoints";
import { apiClient } from "../httpClient";
import { formatStaff } from "../normalizers/staff";
import { StaffMember } from "@/types";

export const StaffService = {
  async getStaff(): Promise<StaffMember[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.staff, { params: { limit: 100 } });
      const list = res.data?.data || res.data;
      if (Array.isArray(list)) {
        return list.map(formatStaff);
      }
      return [];
    } catch {
      return [];
    }
  },

  async createStaff(payload: Partial<StaffMember>): Promise<StaffMember> {
    try {
      const defaultPermissions = {
        canViewBuyPrice: payload.role === "admin",
        canEditCustomers: true,
        canProcessReturn: true,
        canExportExcel: payload.role === "admin",
      };

      const backendPayload: any = {
        name: payload.name?.trim(),
        email: payload.email?.trim(),
        password: String(payload.password || "").trim(),
        phone: payload.phone?.trim() || "",
        role: payload.role || "manager",
        permissions:
          payload.permissionsObj ||
          (typeof payload.permissions === "object" && !Array.isArray(payload.permissions)
            ? payload.permissions
            : defaultPermissions),
      };

      if (payload.branchId) {
        backendPayload.branchId = payload.branchId;
      }
      if (payload.branchName) {
        backendPayload.branchName = payload.branchName;
      }

      const res = await apiClient.post(ApiEndpoints.staff, backendPayload);
      const raw = res.data?.data || res.data;
      return formatStaff(raw);
    } catch (error: any) {
      console.error("Failed to create staff:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async updatePermissions(
    id: string,
    permissions: Record<string, boolean> | string[]
  ): Promise<any> {
    try {
      const permObj: Record<string, boolean> = {
        canViewBuyPrice: false,
        canEditCustomers: false,
        canProcessReturn: false,
        canExportExcel: false,
      };

      if (Array.isArray(permissions)) {
        permissions.forEach((k) => {
          permObj[k] = true;
        });
      } else if (typeof permissions === "object" && permissions !== null) {
        Object.assign(permObj, permissions);
      }

      const res = await apiClient.patch(ApiEndpoints.staffPermissions(id), {
        permissions: permObj,
      });
      return res.data;
    } catch (error: any) {
      console.error("Failed to update staff permissions:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async deleteStaff(id: string): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.staffById(id));
      return res.data;
    } catch (error: any) {
      console.error("Failed to delete staff:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },
};
