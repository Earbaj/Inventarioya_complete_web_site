export type UserRole = "superadmin" | "admin" | "manager";

export interface UserPermissions {
  canProcessReturn?: boolean;
  canExportExcel?: boolean;
  canEditCustomers?: boolean;
  canViewBuyPrice?: boolean;
  canOverridePrice?: boolean;
  [key: string]: any;
}

export interface User {
  id?: string;
  uid?: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  logoUrl?: string;
  role: UserRole;
  shopId?: string;
  shopName?: string;
  ownerName?: string;
  branchId?: string;
  subscriptionTier?: "free" | "standard" | "premium" | string;
  subscriptionExpiresAt?: string;
  permissions?: UserPermissions;
  avatarUrl?: string;
  createdAt?: string;
}

export interface UpdateProfilePayload {
  name: string;
  phone?: string;
  address?: string;
  logoUrl?: string;
}

export interface UpdateProfileResponse {
  message: string;
  user: User;
}

export interface AuthResponse {
  token: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: string | number;
  refreshExpiresIn?: string | number;
  sessionId?: string;
  user: User;
  shop?: Shop;
}

export interface RefreshTokenResponse {
  token: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: string | number;
  refreshExpiresIn?: string | number;
  sessionId?: string;
}

export interface AuthSession {
  id: string;
  deviceName?: string;
  platform?: string;
  ipAddress?: string;
  lastUsedAt?: string;
  expiresAt?: string;
  createdAt?: string;
  isCurrent?: boolean;
}

export interface ActiveSessionsResponse {
  totalActiveDevices: number;
  sessions: AuthSession[];
}

export interface Shop {
  id: string;
  shopId?: string;
  name: string;
  ownerName?: string;
  email: string;
  phone?: string;
  role?: string;
  address?: string;
  logoUrl?: string;
  subscriptionTier?: "free" | "standard" | "premium" | string;
  subscriptionPlan?: string;
  subscriptionStatus?: "active" | "trial" | "expired" | "pending";
  subscriptionExpiresAt?: string | null;
  expiresAt?: string;
  managerCount?: number;
  branchesCount?: number;
  totalSales?: number;
  createdAt?: string;
}

export interface DashboardStats {
  // Direct backend response keys from /api/dashboard/stats:
  totalSalesRevenue?: string | number;
  totalPaidCollected?: string | number;
  totalDueAmount?: string | number;
  totalExpenses?: string | number;
  netProfit?: string | number;
  totalItemsCount?: number;
  lowStockCount?: number;
  totalCustomersCount?: number;
  totalCustomerDue?: string | number;
  totalInvoicesCount?: number;

  // Fallbacks & chart data:
  todaySales?: number;
  todayOrders?: number;
  totalRevenue?: number;
  totalCustomers?: number;
  lowStockItems?: number;
  monthlyRevenue?: number;
  totalDueBalance?: number;
  recentSales?: Invoice[];
  salesChartData?: { date: string; amount: number; orders: number }[];
}

export interface SuperAdminStats {
  // Direct backend keys from /api/dashboard/superadmin:
  totalRegisteredShops?: number;
  totalManagersCount?: number;
  freeTierShopsCount?: number;
  premiumTierShopsCount?: number;
  pendingPaymentRequestsCount?: number;
  totalSubscriptionRevenue?: string | number;
  platformTotalItems?: number;
  platformTotalSales?: number;

  // Fallback compatibility keys:
  totalShops?: number;
  activeSubscriptions?: number;
  pendingVerifications?: number;
  totalPlatformRevenue?: number;
  monthlyGrowthRate?: number;
  recentRegistrations?: Shop[];
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  itemCount?: number;
  createdAt?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  code?: string;
  barcode?: string;
  categoryId?: string;
  categoryName?: string;
  category?: string;
  costPrice: number;
  sellingPrice: number;
  sellPrice?: string | number;
  buyPrice?: string | number;
  stockQuantity: number;
  minStockAlert: number;
  lowStockThreshold?: number;
  reorderLevel?: number;
  isLowStock?: boolean;
  unit: string; // e.g. "pcs", "kg", "box"
  imageUrl?: string;
}

export interface CartItem extends ProductItem {
  cartQuantity: number;
  discount: number; // percentage or fixed
  lineTotal: number;
}

export interface InvoiceItem {
  productId?: string;
  itemId?: string;
  productName?: string;
  name?: string;
  sku?: string;
  unit?: string;
  quantity: number;
  price?: number;
  unitPrice?: number | string;
  discount?: number | string;
  discountType?: "amount" | "percentage" | string;
  total?: number;
  totalPrice?: number | string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceNo?: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  items: InvoiceItem[];
  subtotal: number;
  originalSubtotal?: number | string;
  discount: number;
  tax?: number;
  grandTotal: number;
  originalGrandTotal?: number | string;
  netGrandTotal?: number | string;
  netTotal?: number;
  totalRefunded?: number | string;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: "CASH" | "CARD" | "BKASH" | "NAGAD" | "BANK" | "DUE" | string;
  paymentStatus?: "paid" | "due" | "partial" | string;
  cashierName: string;
  createdByName?: string;
  createdByRole?: string;
  servedBy?: {
    id?: string;
    name?: string;
    role?: string;
  };
  branchId?: string | null;
  branchName?: string;
  createdAt: string;
  date?: string;
  status: "PAID" | "PARTIAL" | "DUE" | "REFUNDED" | string;
  isReturned?: "none" | "partial" | "full" | "partially_returned" | "fully_returned" | string;
}

export interface ReturnedItemDetail {
  itemId: string;
  name?: string;
  quantity: number;
  refundAmountPerUnit?: number | string;
  refundAmount?: number | string;
  unitPrice?: number;
  effectivePrice?: number;
}

export interface ReturnRecord {
  id: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  saleId: string;
  invoiceNumber: string;
  originalGrandTotal?: string | number;
  totalRefunded?: string | number;
  netGrandTotal?: string | number;
  returnedItems: ReturnedItemDetail[];
  totalRefund?: string | number;
  totalRefundAmount?: string | number;
  dueReduced?: string | number;
  dueAdjusted?: string | number;
  cashRefund?: string | number;
  cashPayout?: string | number;
  remainingDue?: string | number;
  refundMethod: "cash" | "due_adjust" | "bkash" | "nagad" | string;
  date?: string | Date;
  createdAt?: string;
  processedBy?: string;
  processedByName?: string;
  branchId?: string;
  branchName?: string;
  reason?: string;
}

export interface ProcessReturnPayload {
  saleId: string;
  customerId?: string;
  refundMethod?: "cash" | "due_adjust" | "bkash" | "nagad" | string;
  returnedItems: {
    itemId: string;
    quantity: number;
  }[];
}

export interface Expense {
  id: string;
  title: string;
  category: "Rent" | "Salary" | "Utilities" | "Inventory" | "Marketing" | "Maintenance" | "Other";
  amount: number;
  date: string;
  note?: string;
  branchId?: string;
  recordedBy?: string;
}

export interface Supplier {
  id: string;
  name: string;
  companyName: string;
  phone: string;
  email?: string;
  address?: string;
  totalBalanceDue: number;
}

export interface PurchaseOrderItem {
  id?: string;
  itemId: string;
  name: string;
  quantity: number;
  buyPrice: number;
  totalPrice: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  supplierCompany?: string;
  orderDate: string;
  date?: string;
  deliveryDate?: string;
  totalCost: number;
  totalAmount?: number;
  paidAmount: number;
  dueAmount?: number;
  status: "PENDING" | "RECEIVED" | "CANCELLED" | string;
  itemsCount: number;
  items?: PurchaseOrderItem[];
  note?: string;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  managerName?: string;
  isMainBranch?: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  password?: string;
  phone: string;
  role: "admin" | "manager" | string;
  branchId?: string;
  branchName?: string;
  permissions?: string[];
  permissionsObj?: UserPermissions;
  isActive: boolean;
}

export interface SubscriptionPackage {
  id: string;
  name: string;
  price: number;
  currency?: string;
  durationDays?: number;
  billingPeriod?: "monthly" | "yearly" | string;
  features?: string[];
  isPopular?: boolean;
  limits?: {
    customers: number | string;
    managers: number | string;
    items: number | string;
    sales: number | string;
  };
  description?: string;
  maxBranches?: number | string;
  maxStaff?: number | string;
  maxProducts?: number | string;
  maxInvoicesPerMonth?: number | string;
  maxStaffAccounts?: number | string;
  hasAIFeatures?: boolean;
}

export interface PaymentInfo {
  merchantName?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  bankDetails?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branch?: string;
  };
  bankAccount?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branchName?: string;
  };
  instructions?: string[];
  instructionNotes?: string[];
}

export interface ManualPaymentSubmission {
  id?: string;
  userId?: string;
  shopId?: string;
  shopName?: string;
  packageId: string;
  packageName?: string;
  amount: number | string;
  paymentMethod: "BKASH" | "NAGAD" | "ROCKET" | "BANK" | "manual_bkash" | "manual_nagad" | "manual_bank" | "manual_rocket" | string;
  transactionId?: string;
  trxId?: string;
  senderPhone?: string;
  accountNo?: string;
  screenshotUrl?: string;
  status?: "pending" | "approved" | "rejected" | string;
  submittedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  approvedAt?: string | null;
  approvedBy?: string | null;
  rejectionReason?: string | null;
}

export interface TrashItem {
  id: string;
  entityType: "item" | "product" | "category" | "expense" | "supplier" | "sale" | "return" | "customer" | string;
  name: string;
  details?: string;
  deletedAt: string;
  deletedBy?: string;
  invoiceNumber?: string;
  customerName?: string;
  grandTotal?: number;
  totalRefund?: number;
  sku?: string;
  sellPrice?: number;
  stockQuantity?: number;
  phone?: string;
  closingBalance?: number;
  category?: string;
  amount?: number;
}

export interface AIDemandForecast {
  productId: string;
  productName: string;
  currentStock: number;
  predictedDemandNext30Days: number;
  riskLevel: "HIGH_DEFICIT" | "OPTIMAL" | "OVERSTOCKED";
  recommendedOrderQuantity: number;
  reasoning: string;
}

export interface AICustomerCreditScore {
  customerId: string;
  customerName: string;
  creditScore: number; // 0 - 100
  riskTier: "LOW_RISK" | "MEDIUM_RISK" | "HIGH_RISK";
  maxCreditLimit: number;
  repaymentProbability: string;
  summary: string;
}

export interface AIBusinessAdvice {
  headline: string;
  insights: {
    category: "Revenue" | "Inventory" | "Expenses" | "Customer Retention";
    observation: string;
    actionableStep: string;
    potentialImpact: string;
  }[];
}

export interface AIQuotaStatus {
  shopId: string;
  subscriptionTier?: string;
  monthlyLimit: number;
  usedThisMonth: number;
  remainingThisMonth: number;
  isLimitReached: boolean;
  resetsAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  openingBalance?: string | number;
  closingBalance?: string | number;
  totalPurchases?: number;
  totalDue?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerLedgerEntry {
  id: string;
  type: "opening" | "sale" | "return" | "payment" | string;
  referenceId?: string;
  date: string;
  description: string;
  amount: string | number;
  previousBalance: string | number;
  newBalance: string | number;
}

export interface PaginatedCustomerLedgerResponse {
  data: CustomerLedgerEntry[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface WhatsAppReminderResponse {
  customerId: string;
  customerName: string;
  customerPhone: string;
  cleanPhone: string;
  dueAmount: string;
  message: string;
  whatsappUrl: string;
}

export interface PaginatedCustomersResponse {
  data: Customer[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    totalCustomerDue?: string | number;
  };
  summary?: {
    totalCustomerDue?: string | number;
    totalDue?: string | number;
  };
}

export interface PaginatedSalesResponse {
  data: Invoice[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export type PaymentMethod = "cash" | "bkash" | "nagad" | "card" | "bank" | string;

export interface ProcessCustomerPaymentPayload {
  customerId: string;
  amount: number;
  paymentMethod: "cash" | "bkash" | "nagad" | "card" | "bank" | string;
}

export interface CustomerPaymentResponse {
  id: string;
  customerId: string;
  customerName: string;
  amount: string | number;
  paymentMethod: string;
  date: string;
  receivedBy?: string;
  previousBalance?: string | number;
  newBalance?: string | number;
}

export interface CustomerPaymentHistoryItem {
  id: string;
  customerId: string;
  customerName: string;
  amount: string | number;
  paymentMethod: string;
  date: string;
  receivedBy?: string;
}

export interface PaginatedCustomerPaymentsResponse {
  data: CustomerPaymentHistoryItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}


