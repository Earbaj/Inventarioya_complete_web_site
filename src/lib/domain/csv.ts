export interface BuildCsvOptions {
  /** Keys to omit from both headers and rows (e.g., ["CostPrice"] for non-privileged users). */
  omitColumns?: readonly string[];
  /** Explicit column order. Defaults to keys of the first row. */
  columns?: readonly string[];
}

/**
 * Neutralizes spreadsheet formula injection (=, +, @, tab, CR, and non-numeric -)
 * while preserving valid negative numbers (e.g., "-42.50") and RFC-4180 quoting.
 */
export function sanitizeCsvCell(val: unknown): string {
  let raw = val;
  if (typeof raw === "object" && raw !== null) {
    raw = JSON.stringify(raw);
  }
  let str = String(raw ?? "");
  const isNegativeNumber = /^-\d+(\.\d+)?$/.test(str.trim());
  if (
    /^[=+@\t\r]/.test(str) ||
    (!isNegativeNumber && (str.startsWith("-") || str === "-"))
  ) {
    str = `'${str}`;
  }
  str = str.replace(/"/g, '""');
  return `"${str}"`;
}

export function buildCsvContent<T extends Record<string, unknown>>(
  rows: readonly T[],
  options: BuildCsvOptions = {}
): string {
  if (!rows || rows.length === 0) return "";
  const omitSet = new Set((options.omitColumns || []).map((c) => c.trim()));
  const baseHeaders = options.columns
    ? [...options.columns]
    : Object.keys(rows[0]);
  const headers = baseHeaders.filter((h) => !omitSet.has(h));
  if (headers.length === 0) return "";

  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) =>
    headers.map((header) => sanitizeCsvCell(row[header])).join(",")
  );
  return [headerLine, ...bodyLines].join("\r\n");
}

const INVENTORY_HEADER_ALIASES: Record<string, string> = {
  name: "name",
  productname: "name",
  product_name: "name",
  item: "name",
  itemname: "name",
  sku: "sku",
  code: "sku",
  barcode: "barcode",
  category: "category",
  categoryname: "category",
  buyprice: "buyPrice",
  buy_price: "buyPrice",
  costprice: "buyPrice",
  cost_price: "buyPrice",
  cost: "buyPrice",
  sellprice: "sellPrice",
  sell_price: "sellPrice",
  sellingprice: "sellPrice",
  selling_price: "sellPrice",
  price: "sellPrice",
  stock: "stockQuantity",
  stockquantity: "stockQuantity",
  stock_quantity: "stockQuantity",
  qty: "stockQuantity",
  quantity: "stockQuantity",
  unit: "unit",
  lowstockthreshold: "lowStockThreshold",
  low_stock_threshold: "lowStockThreshold",
  reorderlevel: "lowStockThreshold",
  reorder_level: "lowStockThreshold",
};

/**
 * Maps arbitrary spreadsheet column headers to canonical inventory import field names.
 */
export function normalizeInventoryCsvHeaders(headers: readonly string[]): string[] {
  return headers.map((raw) => {
    const trimmed = String(raw ?? "").trim();
    const key = trimmed.toLowerCase().replace(/[\s-]+/g, "_");
    const compact = key.replace(/_/g, "");
    return INVENTORY_HEADER_ALIASES[key] || INVENTORY_HEADER_ALIASES[compact] || trimmed;
  });
}
