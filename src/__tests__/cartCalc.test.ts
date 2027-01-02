import { describe, it, expect } from "vitest";
import { calculateCartTotals } from "@/lib/domain/cartCalc";

describe("domain/cartCalc", () => {
  it("computes subtotal, discount, tax, and grand total with 2-dp precision", () => {
    const result = calculateCartTotals({
      items: [
        { cartQuantity: 2, sellingPrice: 150.5 },
        { cartQuantity: 0.125, sellingPrice: 80 }, // 10.00
      ],
      discountPercent: 10,
      taxRate: 5,
      paymentMethod: "CASH",
    });

    expect(result.subtotal).toBe(311);
    expect(result.discountAmount).toBe(31.1);
    expect(result.taxAmount).toBe(15.55);
    expect(result.grandTotal).toBe(295.45);
    expect(result.paidAmount).toBe(295.45);
    expect(result.dueAmount).toBe(0);
    expect(result.changeAmount).toBe(0);
  });

  it("preserves intentional manual partial payment when isManualPaid is true", () => {
    const result = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 1000 }],
      paymentMethod: "CASH",
      paidAmount: 400,
      isManualPaid: true,
      isWalkIn: false,
    });

    expect(result.effectivePaymentMethod).toBe("CASH");
    expect(result.paidAmount).toBe(400);
    expect(result.dueAmount).toBe(600);
    expect(result.changeAmount).toBe(0);
  });

  it("switches DUE -> CASH when user enters a positive manual partial payment", () => {
    const result = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 500 }],
      paymentMethod: "DUE",
      paidAmount: 200,
      isManualPaid: true,
      isWalkIn: false,
    });

    expect(result.effectivePaymentMethod).toBe("CASH");
    expect(result.paidAmount).toBe(200);
    expect(result.dueAmount).toBe(300);
  });

  it("does NOT force a 100%-discount (grandTotal === 0) sale to DUE", () => {
    const result = calculateCartTotals({
      items: [{ cartQuantity: 2, sellingPrice: 250 }],
      discountPercent: 100,
      paymentMethod: "DUE",
      isWalkIn: false,
    });

    expect(result.grandTotal).toBe(0);
    expect(result.paidAmount).toBe(0);
    expect(result.dueAmount).toBe(0);
    expect(result.effectivePaymentMethod).toBe("CASH");
  });

  it("blocks DUE and partial payment for walk-in customers", () => {
    const dueAttempt = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 300 }],
      paymentMethod: "DUE",
      isWalkIn: true,
    });
    expect(dueAttempt.effectivePaymentMethod).toBe("CASH");
    expect(dueAttempt.paidAmount).toBe(300);
    expect(dueAttempt.dueAmount).toBe(0);

    const partialAttempt = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 300 }],
      paymentMethod: "CASH",
      paidAmount: 100,
      isManualPaid: true,
      isWalkIn: true,
    });
    expect(partialAttempt.paidAmount).toBe(300);
    expect(partialAttempt.dueAmount).toBe(0);
  });

  it("calculates change correctly when customer overpays", () => {
    const result = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 350 }],
      paymentMethod: "CASH",
      paidAmount: 500,
      isManualPaid: true,
      isWalkIn: true,
    });

    expect(result.paidAmount).toBe(500);
    expect(result.dueAmount).toBe(0);
    expect(result.changeAmount).toBe(150);
  });

  it("clamps invalid discountPercent outside [0, 100]", () => {
    const over = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 100 }],
      discountPercent: 150,
      paymentMethod: "CASH",
    });
    expect(over.discountPercent).toBe(100);
    expect(over.grandTotal).toBe(0);

    const neg = calculateCartTotals({
      items: [{ cartQuantity: 1, sellingPrice: 100 }],
      discountPercent: -25,
      paymentMethod: "CASH",
    });
    expect(neg.discountPercent).toBe(0);
    expect(neg.grandTotal).toBe(100);
  });
});
