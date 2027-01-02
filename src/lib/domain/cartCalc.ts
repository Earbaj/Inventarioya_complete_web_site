import { toMoney, toQty } from "./money";

export type PosPaymentMethod = "CASH" | "CARD" | "BKASH" | "NAGAD" | "BANK" | "DUE";

export interface CartLineInput {
  cartQuantity: number;
  sellingPrice: number;
  lineTotal?: number;
}

export interface CalculateCartTotalsInput {
  items: readonly CartLineInput[];
  discountPercent?: number;
  taxRate?: number;
  paymentMethod: PosPaymentMethod;
  paidAmount?: number;
  isManualPaid?: boolean;
  isWalkIn?: boolean;
}

export interface CartTotalsResult {
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  effectivePaymentMethod: PosPaymentMethod;
  paidAmount: number;
  dueAmount: number;
  changeAmount: number;
}

/**
 * Pure POS financial calculation engine:
 * - Clamps discount% to [0, 100] and tax% to [0, Infinity).
 * - Preserves intentional manual partial payments when `isManualPaid` is true.
 * - Never forces a 100%-discount (grandTotal === 0) sale to DUE.
 * - Blocks DUE and partial payment for walk-in customers.
 */
export function calculateCartTotals(input: CalculateCartTotalsInput): CartTotalsResult {
  const isWalkIn = Boolean(input.isWalkIn);

  const subtotal = toMoney(
    (input.items || []).reduce((sum, item) => {
      const qty = Math.max(0, toQty(item.cartQuantity));
      const unitPrice = Math.max(0, toMoney(item.sellingPrice));
      const line =
        item.lineTotal !== undefined ? Math.max(0, toMoney(item.lineTotal)) : toMoney(qty * unitPrice);
      return sum + line;
    }, 0)
  );

  const safeDiscountPercent = Math.min(100, Math.max(0, Number(input.discountPercent) || 0));
  const discountAmount =
    subtotal > 0 && safeDiscountPercent > 0
      ? toMoney((subtotal * safeDiscountPercent) / 100)
      : 0;

  const safeTaxRate = Math.max(0, Number(input.taxRate) || 0);
  const taxAmount =
    subtotal > 0 && safeTaxRate > 0 ? toMoney((subtotal * safeTaxRate) / 100) : 0;

  const grandTotal = toMoney(Math.max(0, subtotal - discountAmount + taxAmount));

  let effectivePaymentMethod: PosPaymentMethod = input.paymentMethod;
  if (isWalkIn && effectivePaymentMethod === "DUE") {
    effectivePaymentMethod = "CASH";
  }

  let paidAmount: number;
  if (grandTotal === 0) {
    // A 100%-discounted/free sale is settled immediately, never recorded as DUE
    paidAmount = 0;
    if (effectivePaymentMethod === "DUE") {
      effectivePaymentMethod = "CASH";
    }
  } else if (isWalkIn) {
    const manual = toMoney(Math.max(0, input.paidAmount ?? grandTotal));
    paidAmount = input.isManualPaid ? Math.max(grandTotal, manual) : grandTotal;
  } else if (input.isManualPaid) {
    paidAmount = toMoney(Math.max(0, input.paidAmount ?? 0));
    if (paidAmount === 0 && effectivePaymentMethod !== "DUE") {
      effectivePaymentMethod = "DUE";
    } else if (paidAmount > 0 && effectivePaymentMethod === "DUE") {
      effectivePaymentMethod = "CASH";
    }
  } else if (effectivePaymentMethod === "DUE") {
    paidAmount = 0;
  } else {
    paidAmount = grandTotal;
  }

  const dueAmount = toMoney(Math.max(0, grandTotal - paidAmount));
  const changeAmount = toMoney(Math.max(0, paidAmount - grandTotal));

  return {
    subtotal,
    discountPercent: safeDiscountPercent,
    discountAmount,
    taxRate: safeTaxRate,
    taxAmount,
    grandTotal,
    effectivePaymentMethod,
    paidAmount,
    dueAmount,
    changeAmount,
  };
}
