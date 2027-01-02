import { describe, it, expect } from "vitest";
import {
  getEffectiveUnitPrice,
  getRemainingReturnableQty,
  calculateReturnTotals,
} from "@/lib/domain/returnCalc";

describe("domain/returnCalc", () => {
  it("computes effective unit price for fixed and percentage item discounts", () => {
    expect(
      getEffectiveUnitPrice({
        itemId: "a",
        quantity: 2,
        unitPrice: 100,
        discount: 20,
        discountType: "amount",
      })
    ).toBe(90);

    expect(
      getEffectiveUnitPrice({
        itemId: "b",
        quantity: 4,
        unitPrice: 200,
        discount: 25,
        discountType: "percentage",
      })
    ).toBe(150);
  });

  it("subtracts prior returned quantities to prevent double returns", () => {
    const item = { itemId: "item-1", quantity: 5, unitPrice: 100 };
    const priorReturns = [
      { returnedItems: [{ itemId: "item-1", quantity: 2 }] },
      { returnedItems: [{ productId: "item-1", quantity: 1.5 }] },
    ];
    expect(getRemainingReturnableQty(item, priorReturns)).toBe(1.5);

    const overReturned = [{ returnedItems: [{ itemId: "item-1", quantity: 10 }] }];
    expect(getRemainingReturnableQty(item, overReturned)).toBe(0);
  });

  it("applies proportional invoice-level discount, clamps qty, and breaks down due-first refund", () => {
    // 2 items @ 500 each = 1000 subtotal, 100 invoice discount -> factor 0.9
    const result = calculateReturnTotals({
      items: [
        { itemId: "i1", quantity: 2, unitPrice: 500 },
        { itemId: "i2", quantity: 1, unitPrice: 200 },
      ],
      originalSubtotal: 1200,
      invoiceDiscount: 120, // 10% invoice discount -> factor 0.9
      priorReturns: [{ returnedItems: [{ itemId: "i1", quantity: 1 }] }],
      returnQuantities: { i1: 5 }, // request 5, clamped to 1 remaining
      invoiceDueAmount: 300,
    });

    expect(result.totalReturnCount).toBe(1);
    expect(result.grossReturnSubtotal).toBe(500);
    expect(result.discountFactor).toBe(0.9);
    expect(result.totalRefundAmount).toBe(450);
    expect(result.proportionalDiscount).toBe(50);
    expect(result.dueReduced).toBe(300);
    expect(result.cashRefund).toBe(150);
  });

  it("preserves 3-decimal weights without float drift during return calculations", () => {
    const result = calculateReturnTotals({
      items: [{ itemId: "w1", quantity: 1.5, unitPrice: 100 }],
      priorReturns: [{ returnedItems: [{ itemId: "w1", quantity: 0.25 }] }],
      returnQuantities: { w1: 0.125 },
      invoiceDueAmount: 0,
    });

    expect(result.totalReturnCount).toBe(0.125);
    expect(result.totalRefundAmount).toBe(12.5);
    expect(result.cashRefund).toBe(12.5);
    expect(result.dueReduced).toBe(0);
  });
});
