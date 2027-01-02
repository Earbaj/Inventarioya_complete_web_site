function roundDecimals(val: unknown, decimals: number): number {
  if (val === null || val === undefined) return 0;
  let num: number;
  if (typeof val === "number") {
    num = val;
  } else if (typeof val === "string") {
    const cleaned = val.trim().replace(/,/g, "");
    if (!cleaned) return 0;
    num = Number(cleaned);
  } else {
    num = Number(val);
  }
  if (!Number.isFinite(num) || Number.isNaN(num)) return 0;
  const sign = num < 0 ? -1 : 1;
  const factor = 10 ** decimals;
  const scaled = Math.abs(num) * factor;
  // Scale epsilon with magnitude so values like 10000.005 round half-up accurately
  const rounded = (sign * Math.round(scaled + scaled * Number.EPSILON * 2)) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function toMoney(val: unknown): number {
  return roundDecimals(val, 2);
}

export function round2(val: unknown): number {
  return toMoney(val);
}

/**
 * Rounds quantities to 3 decimal places to preserve weights/measures (e.g., 0.125 kg)
 * while eliminating IEEE-754 float drift (e.g., 0.1 + 0.2 -> 0.3).
 */
export function toQty(val: unknown): number {
  return roundDecimals(val, 3);
}

export function formatCurrency(val: unknown, currency: string = "৳"): string {
  const safeNum = toMoney(val);
  return `${currency} ${safeNum.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
