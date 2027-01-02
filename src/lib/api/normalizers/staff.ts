import { StaffMember } from "@/types";

export function formatStaff(raw: any): StaffMember {
  let permsList: string[] = [];
  let permsObj: Record<string, boolean> = {
    canViewBuyPrice: false,
    canEditCustomers: false,
    canProcessReturn: false,
    canExportExcel: false,
    canOverridePrice: false,
  };

  if (raw.permissions && typeof raw.permissions === "object" && !Array.isArray(raw.permissions)) {
    permsObj = {
      canViewBuyPrice: Boolean(raw.permissions.canViewBuyPrice),
      canEditCustomers: Boolean(raw.permissions.canEditCustomers),
      canProcessReturn: Boolean(raw.permissions.canProcessReturn),
      canExportExcel: Boolean(raw.permissions.canExportExcel),
      canOverridePrice: Boolean(raw.permissions.canOverridePrice),
      ...raw.permissions,
    };
    permsList = Object.keys(permsObj).filter((k) => permsObj[k]);
  } else if (Array.isArray(raw.permissions)) {
    permsList = raw.permissions;
    permsList.forEach((k) => {
      permsObj[k] = true;
    });
  } else if (raw.role === "admin") {
    permsObj = {
      canViewBuyPrice: true,
      canEditCustomers: true,
      canProcessReturn: true,
      canExportExcel: true,
      canOverridePrice: true,
    };
    permsList = [
      "canViewBuyPrice",
      "canEditCustomers",
      "canProcessReturn",
      "canExportExcel",
      "canOverridePrice",
    ];
  }

  return {
    id: raw.id || "stf_" + Date.now(),
    name: raw.name || "Staff Member",
    email: raw.email || "",
    phone: raw.phone || "",
    role: raw.role || "manager",
    branchId: raw.branchId || raw.branch?.id,
    branchName:
      raw.assignedBranch ||
      raw.branchName ||
      raw.branch?.name ||
      (raw.branchId ? "Assigned Branch" : "All Branches"),
    permissions: permsList,
    permissionsObj: permsObj,
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
  };
}
