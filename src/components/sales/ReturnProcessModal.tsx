"use client";

import React, { useState, useMemo, useRef } from "react";
import { Invoice, InvoiceItem, ProcessReturnPayload, ReturnRecord } from "@/types";
import { ReturnsService } from "@/lib/api/client";
import { formatCurrency, toMoney, formatDate } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import {
  RotateCcw,
  X,
  AlertCircle,
  CheckCircle2,
  Wallet,
  Loader2,
  Info,
  Lock,
  User,
} from "lucide-react";

interface ReturnProcessModalProps {
  invoice: Invoice;
  isOpen: boolean;
  priorReturns?: ReturnRecord[];
  onClose: () => void;
  onSuccess: (returnRecord?: ReturnRecord) => void;
}

function toQtyLocal(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round((num + Number.EPSILON) * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function ReturnProcessModal({
  invoice,
  isOpen,
  priorReturns = [],
  onClose,
  onSuccess,
}: ReturnProcessModalProps) {
  const { txt } = useLanguage();

  // Quantities to return per item (keyed by item identifier)
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState<"cash" | "due_adjust" | "bkash" | "nagad">("cash");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedReturn, setCompletedReturn] = useState<ReturnRecord | null>(null);

  const isWalkInInvoice = !invoice.customerId || invoice.customerId === "walk-in";

  // Helper to get effective unit price paid per item (accounting for item-level discounts)
  const getEffectiveUnitPrice = (item: InvoiceItem): number => {
    const unitPrice = toMoney(item.unitPrice ?? item.price);
    const discount = toMoney(item.discount);
    const qty = toMoney(item.quantity || 1);
    if (item.discountType === "percent" || item.discountType === "percentage") {
      const factor = Math.max(0, 100 - discount) / 100;
      return toMoney(unitPrice * factor);
    }
    const discountPerUnit = qty > 0 ? discount / qty : 0;
    return toMoney(Math.max(0, unitPrice - discountPerUnit));
  };

  const getItemId = (item: InvoiceItem, index: number): string => {
    return item.itemId || item.productId || (item as any).id || String(index);
  };

  // Sum already-returned quantities per item from prior return records for this invoice
  const priorReturnedMap = useMemo(() => {
    const map: Record<string, number> = {};
    (priorReturns || []).forEach((ret) => {
      const sameSale =
        (ret.saleId && invoice.id && ret.saleId === invoice.id) ||
        (ret.invoiceNumber &&
          invoice.invoiceNumber &&
          ret.invoiceNumber === invoice.invoiceNumber);
      if (!sameSale) return;
      (ret.returnedItems || []).forEach((ri) => {
        if (!ri.itemId) return;
        map[ri.itemId] = toQtyLocal((map[ri.itemId] || 0) + toQtyLocal(ri.quantity));
      });
    });
    return map;
  }, [priorReturns, invoice.id, invoice.invoiceNumber]);

  const getAlreadyReturnedQty = (item: InvoiceItem, index: number): number => {
    const id = getItemId(item, index);
    const fromLog = priorReturnedMap[id] || 0;
    const fromItem = toQtyLocal((item as any).returnedQuantity ?? 0);
    return Math.max(fromLog, fromItem);
  };

  const getRemainingQty = (item: InvoiceItem, index: number): number => {
    const bought = toQtyLocal(item.quantity);
    const returned = getAlreadyReturnedQty(item, index);
    return Math.max(0, toQtyLocal(bought - returned));
  };

  const itemsNetSum = useMemo(() => {
    return toMoney(
      (invoice.items || []).reduce(
        (sum, it) => sum + toMoney(getEffectiveUnitPrice(it) * toMoney(it.quantity)),
        0
      )
    );
  }, [invoice.items]);

  const baseSubtotal = useMemo(() => {
    const sub = toMoney(invoice.originalSubtotal ?? invoice.subtotal);
    return sub > 0 ? sub : itemsNetSum;
  }, [invoice.originalSubtotal, invoice.subtotal, itemsNetSum]);

  const invoiceDiscount = useMemo(() => toMoney(invoice.discount), [invoice.discount]);

  const discountFactor = useMemo(() => {
    if (baseSubtotal <= 0) return 1;
    return Math.max(0, (baseSubtotal - invoiceDiscount) / baseSubtotal);
  }, [baseSubtotal, invoiceDiscount]);

  // Calculations for current return selection (including proportional invoice-level discount)
  const {
    grossReturnSubtotal,
    proportionalDiscount,
    totalRefundAmount,
    totalReturnCount,
    selectedItemsList,
  } = useMemo(() => {
    let gross = 0;
    let count = 0;
    const list: { itemId: string; name: string; quantity: number; unitPrice: number; lineRefund: number }[] = [];

    (invoice.items || []).forEach((item, idx) => {
      const id = getItemId(item, idx);
      const returnQty = toQtyLocal(returnQuantities[id] || 0);
      if (returnQty > 0) {
        const effPrice = getEffectiveUnitPrice(item);
        const grossLine = toMoney(effPrice * returnQty);
        gross = toMoney(gross + grossLine);
        count = toQtyLocal(count + returnQty);
        list.push({
          itemId: id,
          name: item.name || item.productName || "Product",
          quantity: returnQty,
          unitPrice: effPrice,
          lineRefund: toMoney(grossLine * discountFactor),
        });
      }
    });

    const propDiscount =
      baseSubtotal > 0 && invoiceDiscount > 0
        ? toMoney((gross / baseSubtotal) * invoiceDiscount)
        : 0;
    const netRefund = toMoney(Math.max(0, gross - propDiscount));

    return {
      grossReturnSubtotal: gross,
      proportionalDiscount: propDiscount,
      totalRefundAmount: netRefund,
      totalReturnCount: count,
      selectedItemsList: list,
    };
  }, [invoice.items, returnQuantities, baseSubtotal, invoiceDiscount, discountFactor]);

  if (!isOpen) return null;

  // Handle quantity changes
  const handleQuantityChange = (itemId: string, maxQty: number, valStr: string) => {
    const parsed = valStr === "" ? 0 : parseFloat(valStr);
    const safeQty = isNaN(parsed) ? 0 : toQtyLocal(Math.min(maxQty, Math.max(0, parsed)));
    setReturnQuantities((prev) => ({
      ...prev,
      [itemId]: safeQty,
    }));
  };

  // Set all items to max remaining returnable quantity
  const handleSelectAllMax = () => {
    const all: Record<string, number> = {};
    (invoice.items || []).forEach((item, idx) => {
      const id = getItemId(item, idx);
      const remaining = getRemainingQty(item, idx);
      if (remaining > 0) {
        all[id] = remaining;
      }
    });
    setReturnQuantities(all);
  };

  // Reset all return quantities
  const handleClearAll = () => {
    setReturnQuantities({});
  };

  // Due-first refund accounting breakdown
  const currentDueAmount = toMoney(invoice.dueAmount);
  const dueReduction = toMoney(Math.min(totalRefundAmount, currentDueAmount));
  const cashRefundEligible = toMoney(Math.max(0, totalRefundAmount - dueReduction));
  const currentInvoiceTotal = toMoney(invoice.netGrandTotal ?? invoice.grandTotal);
  const newInvoiceGrandTotal = toMoney(Math.max(0, currentInvoiceTotal - totalRefundAmount));
  const newRemainingDue = toMoney(Math.max(0, currentDueAmount - dueReduction));

  // Process the return submission
  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    if (selectedItemsList.length === 0) {
      setErrorMsg(txt("অনুগ্রহ করে অন্তত একটি পণ্য ফেরত নির্বাচন করুন।", "Please select at least one item to return."));
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: ProcessReturnPayload = {
        saleId: invoice.id,
        // Strictly locked to original invoice customerId; cannot reassign credit
        customerId: invoice.customerId || "walk-in",
        refundMethod: isWalkInInvoice && refundMethod === "due_adjust" ? "cash" : refundMethod,
        returnedItems: selectedItemsList.map((item) => ({
          itemId: item.itemId,
          quantity: toQtyLocal(item.quantity),
        })),
      };

      const result = await ReturnsService.processReturn(payload);
      setCompletedReturn(result);
      onSuccess(result);
    } catch (err: any) {
      console.error("Return processing failed:", err);
      setErrorMsg(err.message || "Failed to process return. Please verify items and permissions.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const completedTotalRefund = toMoney(
    completedReturn?.totalRefund ?? completedReturn?.totalRefundAmount ?? totalRefundAmount
  );
  const completedDueReduced = toMoney(
    completedReturn?.dueReduced ?? completedReturn?.dueAdjusted ?? dueReduction
  );
  const completedCashRefund = toMoney(
    completedReturn?.cashRefund ??
      completedReturn?.cashPayout ??
      Math.max(0, completedTotalRefund - completedDueReduced)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl max-h-[94vh] flex flex-col my-auto text-left overflow-hidden">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between pb-3.5 border-b border-slate-800 shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {txt("পণ্য ফেরত ও রিফান্ড প্রসেস", "Sales Return & Restock")}
                </h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-amber-400 text-black font-extrabold shadow-sm">
                  {invoice.invoiceNumber || invoice.invoiceNo}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                {txt("তারিখ:", "Date:")} {formatDate(invoice.createdAt || invoice.date)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            title={txt("বন্ধ করুন", "Close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        {completedReturn ? (
          /* Success Screen */
          <div className="py-6 sm:py-8 text-center space-y-4 overflow-y-auto">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white">
                {txt("পণ্য ফেরত সফলভাবে সম্পন্ন হয়েছে!", "Return Processed Successfully!")}
              </h4>
              <p className="text-xs text-slate-300 mt-1 max-w-sm mx-auto">
                {txt(
                  "ফেরতকৃত পণ্য স্বয়ংক্রিয়ভাবে ইনভেন্টরি স্টকে যুক্ত হয়েছে এবং মেমোর হিসেব পুনর্গণনা করা হয়েছে।",
                  "Returned products have been restocked to inventory and invoice totals have been adjusted."
                )}
              </p>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 max-w-md mx-auto text-xs space-y-2.5 text-left font-mono">
              <div className="flex justify-between text-slate-300">
                <span>{txt("ইনভয়েস নম্বর:", "Invoice No:")}</span>
                <span className="text-black font-black bg-amber-400 px-2 py-0.5 rounded">{completedReturn.invoiceNumber}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>{txt("মোট রিফান্ড ক্রেডিট:", "Total Return Credit:")}</span>
                <span className="text-emerald-400 font-bold text-sm">{formatCurrency(completedTotalRefund)}</span>
              </div>
              <div className="flex justify-between text-indigo-300">
                <span>{txt("বকেয়া থেকে হ্রাস:", "Applied to Due:")}</span>
                <span className="font-bold">-{formatCurrency(completedDueReduced)}</span>
              </div>
              <div className="flex justify-between text-amber-300">
                <span>{txt("নগদ রিফান্ড / পে-আউট:", "Cash Refund Payout:")}</span>
                <span className="font-bold">{formatCurrency(completedCashRefund)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>{txt("রিফান্ড মেথড:", "Refund Method:")}</span>
                <span className="text-amber-400 uppercase font-bold">{completedReturn.refundMethod}</span>
              </div>
              {completedReturn.netGrandTotal != null && (
                <div className="flex justify-between text-slate-300 pt-2 border-t border-slate-800">
                  <span>{txt("নতুন ইনভয়েস ব্যালেন্স:", "New Invoice Total:")}</span>
                  <span className="text-white font-bold">{formatCurrency(completedReturn.netGrandTotal)}</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg transition-colors cursor-pointer"
              >
                {txt("সম্পন্ন ও বন্ধ করুন", "Done & Close")}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitReturn} className="flex-1 min-h-0 flex flex-col pt-3 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2 shrink-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Locked Customer Field (cannot reassign credit to another customer) */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {txt("গ্রাহক (লক করা)", "Customer (Locked)")}
                      </span>
                      <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                    </div>
                    <p className="font-bold text-white truncate">
                      {invoice.customerName || txt("সাধারণ ক্রেতা (Walk-in)", "Walk-in Customer")}
                      {invoice.customerPhone ? (
                        <span className="font-mono text-slate-400 font-normal ml-1.5">
                          ({invoice.customerPhone})
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-semibold text-amber-300 shrink-0 self-start sm:self-auto">
                  <Lock className="w-3 h-3" />
                  {txt("মূল ইনভয়েসের সাথে লকড", "Locked to Original Invoice")}
                </span>
              </div>

              {/* Quick action bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shrink-0">
                <span className="text-slate-300 font-medium text-xs">
                  {txt("ফেরতকৃত পণ্য ও পরিমাণের তালিকা নির্বাচন করুন:", "Select items and quantities to return:")}
                </span>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSelectAllMax}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-black font-black text-xs transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {txt("সব পণ্য নির্বাচন (Full Return)", "Select All (Full Return)")}
                  </button>
                  {totalReturnCount > 0 && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleClearAll}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {txt("খালি করুন", "Reset")}
                    </button>
                  )}
                </div>
              </div>

              {/* Itemized Return Table */}
              <div className="border border-slate-800 rounded-xl bg-slate-950/60 divide-y divide-slate-800/80 overflow-hidden">
                {(invoice.items || []).map((item, idx) => {
                  const id = getItemId(item, idx);
                  const alreadyReturned = getAlreadyReturnedQty(item, idx);
                  const remainingQty = getRemainingQty(item, idx);
                  const isFullyReturnedItem = remainingQty <= 0;
                  const currentReturnQty = returnQuantities[id] || 0;
                  const effPrice = getEffectiveUnitPrice(item);
                  const lineRefund = toMoney(effPrice * currentReturnQty * discountFactor);
                  const isSelected = currentReturnQty > 0;

                  return (
                    <div
                      key={id}
                      className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs transition-none ${
                        isSelected
                          ? "bg-amber-500/10 border-l-2 border-amber-500"
                          : isFullyReturnedItem
                          ? "bg-slate-900/40 opacity-60"
                          : "bg-transparent"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white text-xs sm:text-[13px] leading-snug">
                          {item.name || item.productName || "Product"}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono mt-0.5">
                          <span>
                            {txt("ক্রয়:", "Bought:")} <strong className="text-slate-200">{item.quantity}</strong>
                          </span>
                          {alreadyReturned > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-amber-400">
                                {txt("পূর্বে ফেরত:", "Returned:")} <strong>{alreadyReturned}</strong>
                              </span>
                              <span>·</span>
                              <span className={remainingQty > 0 ? "text-emerald-400" : "text-slate-500"}>
                                {txt("অবশিষ্ট:", "Left:")} <strong>{remainingQty}</strong>
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span>
                            {txt("দর:", "Rate:")} <strong className="text-slate-200">{formatCurrency(effPrice)}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t border-slate-800/60 sm:border-t-0">
                        {/* Quantity Return Stepper / Input */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-300 font-medium">{txt("ফেরত:", "Return:")}</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            max={remainingQty}
                            disabled={isSubmitting || isFullyReturnedItem}
                            value={currentReturnQty === 0 ? "" : currentReturnQty}
                            onChange={(e) => handleQuantityChange(id, remainingQty, e.target.value)}
                            placeholder="0"
                            className="w-16 h-8 bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-lg text-center text-xs font-bold text-white focus:outline-none font-mono disabled:opacity-50"
                          />
                          <button
                            type="button"
                            disabled={isSubmitting || isFullyReturnedItem}
                            onClick={() =>
                              setReturnQuantities((prev) => ({
                                ...prev,
                                [id]: remainingQty,
                              }))
                            }
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title={txt("অবশিষ্ট পুরো পরিমাণ নির্বাচন করুন", "Return all remaining")}
                          >
                            {txt("সব", "Max")}
                          </button>
                        </div>

                        {/* Refund for this item */}
                        <div className="min-w-[80px] text-right font-mono text-xs font-bold">
                          {isSelected ? (
                            <span className="text-emerald-400 text-sm">-{formatCurrency(lineRefund)}</span>
                          ) : (
                            <span className="text-slate-600">-</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Refund Method & Adjustment Selection */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-2.5 text-xs">
                <label className="block text-slate-200 font-bold text-xs">
                  {txt("রিফান্ড মাধ্যম / সমন্বয় পদ্ধতি (Refund Method):", "Refund & Settlement Method:")}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "cash", label: txt("নগদ রিফান্ড (Cash)", "Cash Refund") },
                    { id: "due_adjust", label: txt("বকেয়া সমন্বয় (Due Adjust)", "Due Adjust") },
                    { id: "bkash", label: txt("বিকাশ (bKash)", "bKash") },
                    { id: "nagad", label: txt("নগদ (Nagad)", "Nagad") },
                  ].map((m) => {
                    const isSelected = refundMethod === m.id;
                    const isMethodDisabled = isSubmitting || (m.id === "due_adjust" && isWalkInInvoice);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isMethodDisabled}
                        onClick={() => setRefundMethod(m.id as any)}
                        className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1.5 ${
                          isMethodDisabled
                            ? "bg-slate-900/50 border-slate-800/60 text-slate-600 opacity-50 cursor-not-allowed"
                            : isSelected
                            ? "bg-amber-400 border-amber-300 text-black font-extrabold shadow-md scale-[1.02] cursor-pointer"
                            : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 cursor-pointer"
                        }`}
                      >
                        <span className="text-xs font-bold leading-tight">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {refundMethod === "due_adjust" && !isWalkInInvoice && (
                  <div className="flex items-center gap-1.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-medium">
                    <Info className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>
                      {txt(
                        "কাস্টমারের বকেয়া খাতা থেকে এই রিফান্ড সমপরিমাণ টাকা স্বয়ংক্রিয়ভাবে মাইনাস হয়ে সমন্বয় হবে।",
                        "This refund will automatically be credited against customer due balance in their ledger."
                      )}
                    </span>
                  </div>
                )}
              </div>

              {/* Financial Summary & Due-First Refund Breakdown */}
              <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-3 sm:p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="font-medium">{txt("নির্বাচিত ফেরত পণ্য:", "Selected Return Items:")}</span>
                  <span className="font-bold text-white font-mono text-sm">{totalReturnCount} pcs</span>
                </div>

                {proportionalDiscount > 0 && (
                  <>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>{txt("পণ্য মূল্য (ছাড়ের আগে):", "Returned Items Gross:")}</span>
                      <span className="font-mono">{formatCurrency(grossReturnSubtotal)}</span>
                    </div>
                    <div className="flex items-center justify-between text-emerald-400">
                      <span>{txt("আনুপাতিক ইনভয়েস ছাড় বাদ:", "Proportional Invoice Discount:")}</span>
                      <span className="font-mono font-semibold">-{formatCurrency(proportionalDiscount)}</span>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between text-slate-200 pt-1 border-t border-slate-800/70">
                  <span className="font-semibold">{txt("মোট রিফান্ড ক্রেডিট:", "Total Return Credit:")}</span>
                  <span className="font-mono font-black text-emerald-400 text-base sm:text-lg">
                    {formatCurrency(totalRefundAmount)}
                  </span>
                </div>

                {/* Due-First Accounting Breakdown */}
                <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 space-y-2">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                    {txt("রিফান্ড সমন্বয় বিভাজন (বকেয়া অগ্রাধিকার)", "Refund Breakdown (Due-First Settlement)")}
                  </p>
                  <div className="flex items-center justify-between text-indigo-300">
                    <span>
                      {txt("১. অবশিষ্ট বকেয়া হ্রাস (Due Reduction):", "1. Reduces Remaining Due First:")}
                    </span>
                    <span className="font-mono font-bold">
                      {formatCurrency(dueReduction)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pl-3">
                    <span>{txt("বকেয়া পরিবর্তন:", "Invoice Due Balance:")}</span>
                    <span className="font-mono">
                      {formatCurrency(currentDueAmount)} &rarr;{" "}
                      <strong className="text-slate-200">{formatCurrency(newRemainingDue)}</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-amber-300 pt-1.5 border-t border-slate-800/80">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Wallet className="w-3.5 h-3.5 text-amber-400" />
                      {txt("২. নগদ ফেরতযোগ্য পরিমাণ (Cash Payout):", "2. Eligible Cash Payout:")}
                    </span>
                    <span className="font-mono font-black text-sm text-amber-300">
                      {formatCurrency(cashRefundEligible)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-slate-300 text-xs">
                  <span className="font-medium">{txt("মেমোর নতুন নিট মূল্য (New Net Total):", "New Net Invoice Total:")}</span>
                  <span className="font-mono font-bold text-white text-sm">
                    {formatCurrency(newInvoiceGrandTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 mt-3 border-t border-slate-800 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
              >
                {txt("বাতিল", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || totalReturnCount <= 0}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-black text-xs shadow-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>{txt("প্রসেস হচ্ছে...", "Processing...")}</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4 text-black" />
                    <span>
                      {txt(
                        `ফেরত নিশ্চিত করুন (${formatCurrency(totalRefundAmount)})`,
                        `Confirm Return (${formatCurrency(totalRefundAmount)})`
                      )}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
