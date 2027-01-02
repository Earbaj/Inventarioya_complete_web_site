import { PurchaseOrder, PurchaseOrderItem, Supplier } from "@/types";

export function formatPurchaseOrder(raw: any): PurchaseOrder {
  const rawItems = raw.items || [];
  const items: PurchaseOrderItem[] = rawItems.map((i: any) => ({
    id: i.id,
    itemId: i.itemId || i.id,
    name: i.name || i.itemName || "Item",
    quantity: Number(i.quantity ?? 0),
    buyPrice: Number(i.buyPrice ?? 0),
    totalPrice: Number(i.totalPrice ?? Number(i.quantity ?? 0) * Number(i.buyPrice ?? 0)),
  }));

  const totalCost = Number(raw.totalAmount ?? raw.totalCost ?? 0);
  const paidAmount = Number(raw.paidAmount ?? 0);
  const dueAmount = Number(raw.dueAmount ?? Math.max(0, totalCost - paidAmount));
  const rawStatus = (raw.status || "received").toString().toUpperCase();

  return {
    id: raw.id || "po_" + Date.now(),
    poNumber: raw.poNumber || "PO-" + new Date().getFullYear(),
    supplierId: raw.supplierId || "",
    supplierName:
      raw.supplierName ||
      (raw.supplierCompany ? `${raw.supplierCompany} (${raw.supplierName})` : "Supplier"),
    supplierCompany: raw.supplierCompany,
    orderDate: raw.date
      ? new Date(raw.date).toISOString().split("T")[0]
      : raw.orderDate || new Date().toISOString().split("T")[0],
    date: raw.date,
    deliveryDate: raw.deliveryDate,
    totalCost,
    totalAmount: totalCost,
    paidAmount,
    dueAmount,
    status: rawStatus,
    itemsCount: items.length > 0 ? items.length : Number(raw.itemsCount ?? 1),
    items,
    note: raw.note || "",
  };
}

export function formatSupplier(raw: any): Supplier {
  return {
    id: raw.id || "sup_" + Date.now(),
    name: raw.name || "Supplier",
    companyName: raw.companyName || raw.company || raw.name || "Vendor",
    phone: raw.phone || "",
    email: raw.email || "",
    address: raw.address || "",
    totalBalanceDue: Number(
      raw.totalBalanceDue ??
        raw.balanceDue ??
        raw.dueAmount ??
        raw.due ??
        raw.balance ??
        raw.totalDue ??
        0
    ),
  };
}
