import { toMoney } from "@/lib/domain/money";
import { Invoice, InvoiceItem } from "@/types";

export function normalizeInvoice(data: any): Invoice {
  if (!data) return {} as Invoice;

  const items: InvoiceItem[] = (data.items || []).map((i: any) => {
    const qty = toMoney(i.quantity || 1);
    const unitPrice = toMoney(i.unitPrice ?? i.price ?? i.sellingPrice ?? 0);
    const discount = toMoney(i.discount ?? 0);
    const lineTotal = toMoney(
      i.totalPrice ?? i.total ?? Math.max(0, qty * unitPrice - discount)
    );
    const name = i.name || i.productName || "Item";
    const pId = i.itemId || i.productId || i.id || "";

    return {
      productId: pId,
      itemId: pId,
      productName: name,
      name: name,
      quantity: qty,
      price: unitPrice,
      unitPrice: unitPrice,
      discount: discount,
      discountType: i.discountType || "amount",
      total: lineTotal,
      totalPrice: lineTotal,
    };
  });

  const subtotal = toMoney(data.subtotal ?? data.originalSubtotal ?? 0);
  const discount = toMoney(data.discount ?? 0);
  const tax = toMoney(data.tax ?? 0);
  const grandTotal = toMoney(
    data.grandTotal ?? data.netGrandTotal ?? data.netTotal ?? Math.max(0, subtotal - discount + tax)
  );
  const paidAmount = toMoney(data.paidAmount ?? 0);
  const dueAmount = toMoney(data.dueAmount ?? Math.max(0, grandTotal - paidAmount));
  const rawStatus = String(data.paymentStatus || data.status || "").toUpperCase();
  const status: "PAID" | "PARTIAL" | "DUE" | "REFUNDED" =
    rawStatus === "PAID"
      ? "PAID"
      : rawStatus === "PARTIAL"
      ? "PARTIAL"
      : rawStatus === "DUE"
      ? "DUE"
      : rawStatus === "REFUNDED" || data.isReturned === "full"
      ? "REFUNDED"
      : dueAmount <= 0
      ? "PAID"
      : paidAmount > 0
      ? "PARTIAL"
      : "DUE";

  const cashier =
    data.createdByName ||
    data.servedBy?.name ||
    data.cashierName ||
    "Cashier";

  const dateStr = data.date || data.createdAt || new Date().toISOString();

  return {
    id: data.id || "inv_" + Date.now(),
    invoiceNumber: data.invoiceNumber || data.invoiceNo || "INV-" + Date.now(),
    invoiceNo: data.invoiceNo || data.invoiceNumber,
    customerId: data.customerId || "walk-in",
    customerName: data.customerName || "Walk-in Customer",
    customerPhone: data.customerPhone || "",
    items,
    subtotal,
    originalSubtotal: data.originalSubtotal ?? subtotal,
    discount,
    tax,
    grandTotal,
    originalGrandTotal: data.originalGrandTotal ?? grandTotal,
    netGrandTotal: data.netGrandTotal ?? grandTotal,
    netTotal: Number(data.netTotal ?? grandTotal),
    totalRefunded: Number(data.totalRefunded ?? 0),
    paidAmount,
    dueAmount,
    paymentMethod:
      data.paymentMethod || (dueAmount === grandTotal && paidAmount === 0 ? "DUE" : "CASH"),
    paymentStatus: (data.paymentStatus || status).toLowerCase(),
    cashierName: cashier,
    createdByName: data.createdByName || cashier,
    createdByRole: data.createdByRole || data.servedBy?.role || "admin",
    servedBy: data.servedBy || {
      id: data.createdBy,
      name: cashier,
      role: data.createdByRole || "admin",
    },
    branchId: data.branchId || null,
    branchName: data.branchName || "",
    isReturned: data.isReturned || "none",
    createdAt: dateStr,
    date: dateStr,
    status,
  };
}
