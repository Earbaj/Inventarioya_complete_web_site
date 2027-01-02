/**
 * Backward-compatible API barrel.
 * Prefer importing individual services from `@/lib/api/services/*` in new code.
 */
export {
  apiLogs,
  subscribeToApiLogs,
  clearApiLogs,
  type ApiLogEntry,
} from "./apiLogger";
export { subscribeToColdStartBanner } from "./coldStart";
export { apiClient, extractApiErrorMessage } from "./httpClient";

export { normalizeInvoice } from "./normalizers/invoice";
export { normalizePaymentSubmission } from "./normalizers/payment";
export { formatSupplier, formatPurchaseOrder } from "./normalizers/supplier";
export { formatStaff } from "./normalizers/staff";
export { normalizeAiQuota } from "./normalizers/ai";

export { AuthService } from "./services/auth.service";
export { SystemService } from "./services/system.service";
export { DashboardService } from "./services/dashboard.service";
export { SalesService } from "./services/sales.service";
export { ReturnsService } from "./services/returns.service";
export { InventoryService } from "./services/inventory.service";
export { CustomerService } from "./services/customer.service";
export { PaymentService } from "./services/payment.service";
export { ExpensesService } from "./services/expenses.service";
export { SuppliersService } from "./services/suppliers.service";
export { BranchesService } from "./services/branches.service";
export { StaffService } from "./services/staff.service";
export { SubscriptionsService } from "./services/subscriptions.service";
export { TrashService } from "./services/trash.service";
export { AIService } from "./services/ai.service";
