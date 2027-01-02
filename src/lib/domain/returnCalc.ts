import { toMoney, toQty } from "./money";

export interface ReturnableInvoiceItem {
  id?: string;
  itemId?: string;
  productId?: string;
  quantity: number;
  price?: number;
  unitPrice?: number | string;
  discount?: number | string;
  discountType?: "amount" | "percent" | "percentage" | string;
}

export interface PriorReturnEntry {
  returnedItems?: ReadonlyArray<{
    itemId?: string;
    productId?: string;
    quantity?: number | string;
  }>;
}

export interface CalculateReturnTotalsInput {
  items: readonly ReturnableInvoiceItem[];
  returnQuantities: Record<string, number>;
  invoiceDiscount?: number | string;
  originalSubtotal?: number | string;
  priorReturns?: readonly PriorReturnEntry[];
  /** Current unpaid due remaining on the invoice (for due-first refund breakdown). */
  invoiceDueAmount?: number | string;
}

export interface ReturnTotalsResult {
  grossReturnSubtotal: number;
  discountFactor: number;
  proportionalDiscount: number;
  totalRefundAmount: number;
  totalReturnCount: number;
  dueReduced: number;
  cashRefund: number;
}

export function resolveReturnItemId(item: ReturnableInvoiceItem, index: number = 0): string {
  return item.itemId || item.productId || item.id || String(index);
}

/**
 * Computes effective unit price paid after item-level fixed or percentage discount.
 */
export function getEffectiveUnitPrice(item: ReturnableInvoiceItem): number {
  const unitPrice = Math.max(0, toMoney(item.unitPrice ?? item.price));
  const discount = Math.max(0, toMoney(item.discount));
  const qty = Math.max(0, toQty(item.quantity));

  if (item.discountType === "percent" || item.discountType === "percentage") {
    const factor = Math.max(0, 100 - Math.min(100, discount)) / 100;
    return toMoney(unitPrice * factor);
  }

  const discountPerUnit = qty > 0 ? discount / qty : 0;
  return toMoney(Math.max(0, unitPrice - discountPerUnit));
}

/**
 * Returns remaining quantity eligible for return after subtracting any prior return records.
 */
export function getRemainingReturnableQty(
  item: ReturnableInvoiceItem,
  priorReturns: readonly PriorReturnEntry[] = [],
  index: number = 0
): number {
  const soldQty = Math.max(0, toQty(item.quantity));
  const targetId = resolveReturnItemId(item, index);
  const altIds = new Set(
    [targetId, item.itemId, item.productId, item.id].filter((v): v is string => Boolean(v))
  );

  let alreadyReturned = 0;
  for (const ret of priorReturns) {
    for (const ri of ret.returnedItems || []) {
      const riId = ri.itemId || ri.productId;
      if (riId && altIds.has(riId)) {
        alreadyReturned = toQty(alreadyReturned + Math.max(0, toQty(ri.quantity)));
      }
    }
  }

  return toQty(Math.max(0, soldQty - alreadyReturned));
}

/**
 * Calculates refund totals applying both item-level and proportional invoice-level discounts,
 * clamping quantities to remaining returnable stock, and breaking down due-first adjustment.
 */
export function calculateReturnTotals(input: CalculateReturnTotalsInput): ReturnTotalsResult {
  const items = input.items || [];
  const priorReturns = input.priorReturns || [];

  const itemsNetSum = toMoney(
    items.reduce(
      (sum, item) => sum + toMoney(getEffectiveUnitPrice(item) * Math.max(0, toQty(item.quantity))),
      0
    )
  );

  const sub = toMoney(input.originalSubtotal);
  const baseSubtotal = sub > 0 ? sub : itemsNetSum;
  const invoiceDiscount = Math.max(0, toMoney(input.invoiceDiscount));
  const discountFactor =
    baseSubtotal > 0 ? Math.max(0, (baseSubtotal - invoiceDiscount) / baseSubtotal) : 1;

  let grossReturnSubtotal = 0;
  let totalReturnCount = 0;

  items.forEach((item, index) => {
    const id = resolveReturnItemId(item, index);
    const requestedQty = Math.max(0, toQty(input.returnQuantities[id] ?? 0));
    const maxQty = getRemainingReturnableQty(item, priorReturns, index);
    const clampedQty = Math.min(requestedQty, maxQty);
    if (clampedQty <= 0) return;

    const unitNet = getEffectiveUnitPrice(item);
    grossReturnSubtotal = toMoney(grossReturnSubtotal + toMoney(unitNet * clampedQty));
    totalReturnCount = toQty(totalReturnCount + clampedQty);
  });

  const totalRefundAmount = toMoney(Math.max(0, grossReturnSubtotal * discountFactor));
  const proportionalDiscount = toMoney(Math.max(0, grossReturnSubtotal - totalRefundAmount));

  const dueAvailable = Math.max(0, toMoney(input.invoiceDueAmount));
  const dueReduced = toMoney(Math.min(dueAvailable, totalRefundAmount));
  const cashRefund = toMoney(Math.max(0, totalRefundAmount - dueReduced));

  return {
    grossReturnSubtotal,
    discountFactor,
    proportionalDiscount,
    totalRefundAmount,
    totalReturnCount,
    dueReduced,
    cashRefund,
  };
}
