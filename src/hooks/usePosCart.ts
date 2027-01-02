import { useState, useMemo, useEffect, useCallback } from "react";
import { CartItem, ProductItem } from "@/types";
import { toMoney, generateClientSaleId } from "@/lib/utils";

export type PaymentMethodType = "CASH" | "CARD" | "BKASH" | "NAGAD" | "DUE";

/**
 * 3-decimal quantity helper to preserve weight/fractional quantities (e.g. 0.125 kg)
 * while eliminating IEEE 754 float drift (e.g. 0.1 + 0.2 -> 0.3).
 */
export function toQty(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round((num + Number.EPSILON) * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * পিওএস কার্ট ও ফাইন্যান্সিয়াল ক্যালকুলেশন হুক (POS Cart State & Financial Calculations Hook)
 * পণ্যের পরিমাণ সমন্বয়, সাবটোটাল, ডিসকাউন্ট, গ্র্যান্ড টোটাল, পেইড এবং বকেয়া নির্ভুলভাবে হিসাব করে।
 */
export function usePosCart(
  onStockWarning: (msg: string) => void,
  isWalkIn: boolean = true
) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [taxRate, setTaxRate] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("CASH");
  const [paidAmount, setPaidAmountState] = useState<number>(0);
  const [isManualPaid, setIsManualPaid] = useState<boolean>(false);
  const [clientSaleId, setClientSaleId] = useState<string>(() => generateClientSaleId());

  const setPaidAmount = useCallback((value: number, manual: boolean = true) => {
    const safeVal = toMoney(Math.max(0, Number(value) || 0));
    setIsManualPaid(manual);
    setPaidAmountState(safeVal);
  }, []);

  // সাবটোটাল হিসাব (দশমিক ২ ডিজিট প্রিসিশন সহ)
  const subtotal = useMemo(() => {
    const raw = cart.reduce((sum, item) => sum + toMoney(item.lineTotal), 0);
    return toMoney(raw);
  }, [cart]);

  // ডিসকাউন্ট বা ছাড়ের পরিমাণ হিসাব
  const discountAmount = useMemo(() => {
    if (!subtotal || !discountPercent || discountPercent <= 0) return 0;
    const pct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
    return toMoney((subtotal * pct) / 100);
  }, [subtotal, discountPercent]);

  // ট্যাক্স বা ভ্যাট হিসাব
  const taxAmount = useMemo(() => {
    if (!subtotal || !taxRate || taxRate <= 0) return 0;
    return toMoney((subtotal * (Number(taxRate) || 0)) / 100);
  }, [subtotal, taxRate]);

  // সর্বমোট প্রদেয় বিল (Grand Total)
  const grandTotal = useMemo(() => {
    return toMoney(Math.max(0, subtotal - discountAmount + taxAmount));
  }, [subtotal, discountAmount, taxAmount]);

  // গ্র্যান্ড টোটাল বা পেমেন্ট মেথড পরিবর্তিত হলে স্বয়ংক্রিয়ভাবে পেইড অ্যামাউন্ট নির্ধারণ
  // (ম্যানুয়ালি আংশিক পেমেন্ট দেওয়া থাকলে সেটি ওভাররাইট করবে না)
  useEffect(() => {
    if (paymentMethod === "DUE" && !isWalkIn) {
      setIsManualPaid(false);
      setPaidAmountState(0);
    } else if (!isManualPaid) {
      setPaidAmountState(grandTotal);
    }
  }, [grandTotal, paymentMethod, isWalkIn, isManualPaid]);

  // ওয়াক-ইন কাস্টমার নির্বাচিত থাকলে আংশিক বা বাকি (Due) পেমেন্ট নিষিদ্ধ করা
  useEffect(() => {
    if (isWalkIn) {
      if (paymentMethod === "DUE") {
        setPaymentMethod("CASH");
      }
      if (toMoney(paidAmount) < toMoney(grandTotal)) {
        setIsManualPaid(false);
        setPaidAmountState(grandTotal);
      }
    }
  }, [isWalkIn, grandTotal, paymentMethod, paidAmount]);

  const setFullPaid = useCallback(() => {
    setIsManualPaid(false);
    setPaidAmountState(grandTotal);
    setPaymentMethod((prev) => (prev === "DUE" ? "CASH" : prev));
  }, [grandTotal]);

  const setDuePaid = useCallback(() => {
    if (isWalkIn) return;
    setIsManualPaid(false);
    setPaidAmountState(0);
    setPaymentMethod("DUE");
  }, [isWalkIn]);

  // বাকি বা বকেয়া পরিমাণ
  const dueAmount = useMemo(() => {
    return toMoney(Math.max(0, grandTotal - toMoney(paidAmount)));
  }, [grandTotal, paidAmount]);

  // ফেরতযোগ্য অতিরিক্ত টাকা (Change)
  const changeAmount = useMemo(() => {
    return toMoney(Math.max(0, toMoney(paidAmount) - grandTotal));
  }, [grandTotal, paidAmount]);

  // কার্টে নতুন পণ্য যোগ করা
  const addToCart = (product: ProductItem) => {
    if (product.stockQuantity <= 0) {
      onStockWarning(`"${product.name}" is out of stock and cannot be added!`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        if (existing.cartQuantity >= product.stockQuantity) {
          onStockWarning(
            `Cannot add more! Only ${product.stockQuantity} ${product.unit || "pcs"} available for "${product.name}".`
          );
          return prev;
        }
        const nextQty = toQty(existing.cartQuantity + 1);
        return prev.map((item) =>
          item.id === product.id
            ? {
                ...item,
                cartQuantity: nextQty,
                lineTotal: toMoney(nextQty * toMoney(item.sellingPrice)),
              }
            : item
        );
      } else {
        const unitPrice = toMoney(product.sellingPrice);
        return [
          ...prev,
          {
            ...product,
            sellingPrice: unitPrice,
            cartQuantity: 1,
            discount: 0,
            lineTotal: unitPrice,
          },
        ];
      }
    });
  };

  // সরাসরি সঠিক পরিমাণ ইনপুট দেওয়া
  const setExactQuantity = (productId: string, quantityInput: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === productId) {
          const qty = toQty(Math.max(0, quantityInput));
          const unitPrice = toMoney(item.sellingPrice);
          if (qty > item.stockQuantity) {
            onStockWarning(
              `Only ${item.stockQuantity} ${item.unit || "pcs"} available in stock for "${item.name}". Set to maximum.`
            );
            const maxQty = toQty(item.stockQuantity);
            return { ...item, cartQuantity: maxQty, lineTotal: toMoney(maxQty * unitPrice) };
          }
          return {
            ...item,
            cartQuantity: qty,
            lineTotal: toMoney(qty * unitPrice),
          };
        }
        return item;
      })
    );
  };

  // ইউনিট মূল্য পরিবর্তন (শুধুমাত্র অনুমোদিত ইউজারদের জন্য)
  const setUnitPrice = (productId: string, priceInput: number) => {
    const newPrice = toMoney(Math.max(0, priceInput));
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === productId) {
          return {
            ...item,
            sellingPrice: newPrice,
            lineTotal: toMoney(toQty(item.cartQuantity) * newPrice),
          };
        }
        return item;
      })
    );
  };

  // কার্ট থেকে একক পণ্য মুছে ফেলা
  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  };

  const resetClientSaleId = useCallback(() => {
    setClientSaleId(generateClientSaleId());
  }, []);

  // সম্পূর্ণ কার্ট খালি করা ও নতুন আইডেমপোটেন্সি কী তৈরি করা
  const clearCart = useCallback(() => {
    setCart([]);
    setDiscountPercent(0);
    setPaymentMethod("CASH");
    setIsManualPaid(false);
    setPaidAmountState(0);
    setClientSaleId(generateClientSaleId());
  }, []);

  return {
    cart,
    setCart,
    subtotal,
    discountPercent,
    setDiscountPercent,
    discountAmount,
    taxRate,
    setTaxRate,
    taxAmount,
    grandTotal,
    paymentMethod,
    setPaymentMethod,
    paidAmount,
    setPaidAmount,
    isManualPaid,
    setFullPaid,
    setDuePaid,
    dueAmount,
    changeAmount,
    clientSaleId,
    resetClientSaleId,
    addToCart,
    setExactQuantity,
    setUnitPrice,
    removeFromCart,
    clearCart,
  };
}
