import { describe, it, expect } from "vitest";
import { ApiEndpoints } from "@/lib/api/endpoints";
import {
  normalizeInvoice,
  normalizePaymentSubmission,
  formatStaff,
} from "@/lib/api/client";

describe("api/endpoints contracts", () => {
  it("uses valid backend routes for account deletion, stock update, and payment rejection", () => {
    expect(ApiEndpoints.deleteAccount.endsWith("/api/auth/account")).toBe(true);
    expect(ApiEndpoints.itemStockById("x").endsWith("/api/items/x/stock")).toBe(true);
    expect(ApiEndpoints.rejectPayment("p1").endsWith("/api/subscriptions/payments/p1/reject")).toBe(true);
    expect(ApiEndpoints.approvePayment("p1").endsWith("/api/subscriptions/payments/p1/approve")).toBe(true);
    expect(ApiEndpoints.customerLedger("c1").endsWith("/api/customers/c1/ledger")).toBe(true);
    expect(ApiEndpoints.staffPermissions("s1").endsWith("/api/staff/s1/permissions")).toBe(true);
    expect(ApiEndpoints.aiQuotaStatus.endsWith("/api/ai/status")).toBe(true);
    expect(ApiEndpoints.resetPassword.endsWith("/api/auth/reset-password")).toBe(true);
  });
});

describe("api/client normalizers", () => {
  it("normalizes backend invoice payloads cleanly", () => {
    const raw = {
      id: "inv-1",
      invoiceNumber: "INV-2027-001",
      customerId: "cust-1",
      customerName: "Karim Traders",
      customerPhone: "01711000000",
      subtotal: "1000.00",
      discount: "100.00",
      grandTotal: "900.00",
      paidAmount: "500.00",
      dueAmount: "400.00",
      paymentMethod: "cash",
      paymentStatus: "partial",
      items: [
        {
          itemId: "item-1",
          name: "Mango Juice",
          quantity: "2",
          unitPrice: "500.00",
          totalPrice: "1000.00",
        },
      ],
      createdAt: "2027-01-01T10:00:00.000Z",
    };

    const normalized = normalizeInvoice(raw);
    expect(normalized.id).toBe("inv-1");
    expect(normalized.invoiceNumber).toBe("INV-2027-001");
    expect(normalized.customerName).toBe("Karim Traders");
    expect(normalized.customerPhone).toBe("01711000000");
    expect(normalized.subtotal).toBe(1000);
    expect(normalized.discount).toBe(100);
    expect(normalized.grandTotal).toBe(900);
    expect(normalized.paidAmount).toBe(500);
    expect(normalized.dueAmount).toBe(400);
    expect(normalized.items).toHaveLength(1);
    expect(normalized.items[0].name).toBe("Mango Juice");
    expect(normalized.items[0].quantity).toBe(2);
  });

  it("normalizes manual payment submission payloads with aliases", () => {
    const raw = {
      id: "pay-1",
      userId: "u-1",
      shopName: "Test Store",
      packageId: "premium_yearly",
      amount: "10000",
      paymentMethod: "manual_bkash",
      trxId: "TRX999",
      accountNo: "01700000001",
      status: "approved",
      approvedAt: "2027-01-01T12:00:00.000Z",
    };

    const normalized = normalizePaymentSubmission(raw);
    expect(normalized.id).toBe("pay-1");
    expect(normalized.packageId).toBe("premium_yearly");
    expect(normalized.amount).toBe(10000);
    expect(normalized.transactionId).toBe("TRX999");
    expect(normalized.senderPhone).toBe("01700000001");
    expect(normalized.status).toBe("approved");
  });

  it("maps assignedBranch accurately in formatStaff", () => {
    const staff = formatStaff({
      id: "stf-1",
      name: "Earbaj Manager",
      email: "mgr@example.com",
      role: "manager",
      assignedBranch: "Main Branch",
      permissions: {
        canViewBuyPrice: false,
        canEditCustomers: true,
        canProcessReturn: true,
        canExportExcel: false,
      },
    });

    expect(staff.branchName).toBe("Main Branch");
    expect(staff.permissionsObj?.canEditCustomers).toBe(true);
    expect(staff.permissionsObj?.canViewBuyPrice).toBe(false);
    expect(staff.permissions).toContain("canEditCustomers");
    expect(staff.permissions).not.toContain("canViewBuyPrice");
  });
});
