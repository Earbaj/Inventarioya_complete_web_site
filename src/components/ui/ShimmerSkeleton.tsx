"use client";

import React from "react";

interface ShimmerItemProps {
  className?: string;
  height?: string;
  width?: string;
  rounded?: string;
}

export function ShimmerItem({
  className = "",
  height,
  width,
  rounded = "rounded-lg",
}: ShimmerItemProps) {
  return (
    <div
      className={`relative overflow-hidden bg-slate-200/90 dark:bg-slate-800/80 ${rounded} ${className}`}
      style={{ height, width }}
    >
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 dark:via-white/10 to-transparent pointer-events-none" />
    </div>
  );
}

/**
 * Shimmer Table Row for Data Tables (Inventory, Sales, Customers, Expenses, etc.)
 */
export function ShimmerTableRow({
  cols = 6,
  colWidths,
  className = "",
}: {
  cols?: number;
  colWidths?: string[];
  className?: string;
}) {
  return (
    <tr className={`border-b border-slate-800/60 dark:border-slate-800/60 ${className}`}>
      {Array.from({ length: cols }).map((_, idx) => {
        const defaultWidth =
          idx === 0 ? "w-20" : idx === 1 ? "w-36" : idx === cols - 1 ? "w-16 ml-auto" : "w-24";
        const widthClass = colWidths && colWidths[idx] ? colWidths[idx] : defaultWidth;

        return (
          <td key={idx} className="py-4 px-4">
            <div
              className={`h-4 relative overflow-hidden bg-slate-200/90 dark:bg-slate-800/80 rounded-md ${widthClass}`}
            >
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 dark:via-white/10 to-transparent pointer-events-none" />
            </div>
          </td>
        );
      })}
    </tr>
  );
}

/**
 * Multiple Shimmer Table Rows for seamless table skeleton loading
 */
export function ShimmerTableRows({
  rows = 6,
  cols = 6,
  colWidths,
}: {
  rows?: number;
  cols?: number;
  colWidths?: string[];
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <ShimmerTableRow key={rIdx} cols={cols} colWidths={colWidths} />
      ))}
    </>
  );
}

/**
 * Metric KPI Card Shimmer (Dashboard, Customers, Inventory summaries)
 */
export function ShimmerCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm relative overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between mb-3">
        <ShimmerItem className="h-3 w-24" rounded="rounded" />
        <ShimmerItem className="w-8 h-8" rounded="rounded-xl" />
      </div>
      <ShimmerItem className="h-7 w-32 mb-2" rounded="rounded-lg" />
      <ShimmerItem className="h-2.5 w-20" rounded="rounded" />
    </div>
  );
}

/**
 * Financial Overview KPI Card Shimmer (matches OverviewFinancialCards 1-to-1)
 */
export function ShimmerFinancialCard({
  variant = "default",
}: {
  variant?: "default" | "profit";
}) {
  return (
    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm relative overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <ShimmerItem className="h-3.5 w-28" rounded="rounded" />
        {variant === "profit" ? (
          <ShimmerItem className="h-8 w-16 shrink-0" rounded="rounded-lg" />
        ) : (
          <ShimmerItem className="w-8 h-8 shrink-0" rounded="rounded-lg" />
        )}
      </div>
      <div className="mt-3">
        <div className="flex items-center gap-2">
          <ShimmerItem className="h-8 w-36" rounded="rounded-lg" />
          {variant === "profit" && (
            <ShimmerItem className="h-5 w-12 shrink-0" rounded="rounded-md" />
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <ShimmerItem className="h-3 w-20" rounded="rounded" />
          <ShimmerItem className="h-3 w-16" rounded="rounded" />
        </div>
      </div>
    </div>
  );
}

/**
 * Operational Shortcut Pill Shimmer (matches OverviewOperationPills 1-to-1)
 */
export function ShimmerOperationPill() {
  return (
    <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 relative overflow-hidden">
      <div className="flex items-center gap-3">
        <ShimmerItem className="w-9 h-9 shrink-0" rounded="rounded-lg" />
        <div className="space-y-1.5 flex-1 min-w-0">
          <ShimmerItem className="h-5 w-12" rounded="rounded-md" />
          <ShimmerItem className="h-3 w-24 max-w-full" rounded="rounded" />
        </div>
      </div>
    </div>
  );
}

/**
 * Sales Velocity Bar Chart Shimmer (matches SalesVelocityChart 1-to-1)
 */
const BAR_SKELETON_HEIGHTS = [38, 66, 48, 86, 56, 74, 50];

export function ShimmerSalesVelocityChart() {
  return (
    <div className="lg:col-span-2 p-4 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="space-y-2.5 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <ShimmerItem className="w-4 h-4 shrink-0" rounded="rounded" />
            <ShimmerItem className="h-4 w-44" rounded="rounded" />
            <ShimmerItem className="h-5 w-20" rounded="rounded-full" />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ShimmerItem className="h-3 w-28" rounded="rounded" />
            <ShimmerItem className="h-3 w-24" rounded="rounded" />
            <ShimmerItem className="h-3 w-32 hidden sm:block" rounded="rounded" />
          </div>
        </div>
        <div className="self-start sm:self-auto">
          <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-slate-800 gap-1">
            <ShimmerItem className="h-7 w-16" rounded="rounded-lg" />
            <ShimmerItem className="h-7 w-16" rounded="rounded-lg" />
          </div>
        </div>
      </div>

      <div className="h-64 sm:h-72 w-full relative mt-2 flex flex-col justify-end pt-6">
        <div className="flex-1 relative flex items-end justify-around gap-3 sm:gap-6 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-700/80 pb-0">
          <div className="absolute inset-x-0 top-0 bottom-0 flex flex-col justify-between pointer-events-none">
            <div className="border-t border-dashed border-slate-200/80 dark:border-slate-800/80" />
            <div className="border-t border-dashed border-slate-200/80 dark:border-slate-800/80" />
            <div className="border-t border-dashed border-slate-200/80 dark:border-slate-800/80" />
            <div />
          </div>
          {BAR_SKELETON_HEIGHTS.map((pct, i) => (
            <div
              key={i}
              className="flex-1 max-w-[36px] flex flex-col items-center justify-end gap-1.5 h-full relative z-10"
            >
              <ShimmerItem className="h-2.5 w-7" rounded="rounded" />
              <div className="w-full" style={{ height: `${pct}%` }}>
                <ShimmerItem className="w-full h-full" rounded="rounded-t-lg rounded-b-sm" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-around gap-3 sm:gap-6 px-4 sm:px-8 pt-2.5">
          {BAR_SKELETON_HEIGHTS.map((_, i) => (
            <div key={i} className="flex-1 max-w-[36px] flex justify-center">
              <ShimmerItem className="h-2.5 w-7" rounded="rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Payment Breakdown Donut Chart Shimmer (matches PaymentBreakdownDonut 1-to-1)
 */
export function ShimmerPaymentDonut() {
  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ShimmerItem className="w-2.5 h-2.5 shrink-0" rounded="rounded-full" />
            <ShimmerItem className="h-4 w-36" rounded="rounded" />
          </div>
          <ShimmerItem className="h-5 w-16" rounded="rounded" />
        </div>
        <ShimmerItem className="h-3 w-52 max-w-full mb-4" rounded="rounded" />

        {/* Donut Ring Skeleton */}
        <div className="h-44 w-full flex items-center justify-center">
          <div className="relative w-36 h-36 rounded-full flex items-center justify-center overflow-hidden bg-slate-200/90 dark:bg-slate-800/80">
            <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 dark:via-white/10 to-transparent pointer-events-none" />
            <div className="w-24 h-24 rounded-full bg-slate-900 flex flex-col items-center justify-center gap-1.5 relative z-10">
              <ShimmerItem className="h-2 w-10" rounded="rounded" />
              <ShimmerItem className="h-3.5 w-16" rounded="rounded" />
            </div>
          </div>
        </div>

        {/* 3 Legend Rows */}
        <div className="mt-3 space-y-2.5 pt-2 border-t border-slate-800/80">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShimmerItem className="w-2.5 h-2.5 shrink-0" rounded="rounded-full" />
                <ShimmerItem className="h-3 w-24" rounded="rounded" />
              </div>
              <div className="flex items-center gap-2">
                <ShimmerItem className="h-3 w-16" rounded="rounded" />
                <ShimmerItem className="h-4 w-9" rounded="rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom POS Shortcut Button Skeleton */}
      <div className="pt-4">
        <ShimmerItem className="h-10 w-full" rounded="rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Grid Card Shimmer (Categories, Branches, etc.)
 */
export function ShimmerGridCards({
  count = 6,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`p-5 rounded-2xl bg-slate-900 border border-slate-800 relative overflow-hidden flex flex-col justify-between ${className}`}
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-slate-800/90 mb-3 relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
            <div className="h-4 w-32 bg-slate-800/90 rounded mb-2 relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
            <div className="h-3 w-44 bg-slate-800/60 rounded mb-4 relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
          </div>
          <div className="h-3 w-20 bg-slate-800/50 rounded relative overflow-hidden pt-2 border-t border-slate-800/60">
            <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
          </div>
        </div>
      ))}
    </>
  );
}

/**
 * POS Product Grid Shimmer
 */
export function ShimmerPosProduct({ count = 8 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="p-3 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between h-28 relative overflow-hidden"
        >
          <div>
            <div className="h-3.5 w-24 bg-slate-800/90 rounded mb-2 relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
            <div className="h-2.5 w-14 bg-slate-800/60 rounded relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
          </div>
          <div className="flex items-center justify-between mt-3">
            <div className="h-4 w-14 bg-slate-800/90 rounded relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
            <div className="h-3 w-10 bg-slate-800/60 rounded relative overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none" />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
