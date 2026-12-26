import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toMoney(val: unknown): number {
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
  const rounded = (sign * Math.round((Math.abs(num) + Number.EPSILON) * 100)) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function round2(num: unknown): number {
  return toMoney(num);
}

export function formatCurrency(val: unknown, currency: string = "৳"): string {
  const safeNum = toMoney(val);
  return `${currency} ${safeNum.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateClientSaleId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function isSafeImageUrl(url?: string): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  );
}

export function formatDate(dateString?: string): string {
  if (!dateString) return "N/A";
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

export function downloadCsvFile(data: any[], filename: string) {
  if (!data || !data.length) return;
  const headers = Object.keys(data[0]);
  const rows = data.map((obj) =>
    headers
      .map((header) => {
        let val = obj[header];
        if (typeof val === "object" && val !== null) val = JSON.stringify(val);
        let str = String(val ?? "");
        // Neutralize spreadsheet formula injection while preserving valid negative numbers
        if (
          /^[=+@\t\r]/.test(str) ||
          (/^-[^\d]/.test(str) || str === "-")
        ) {
          str = `'${str}`;
        }
        str = str.replace(/"/g, '""');
        return `"${str}"`;
      })
      .join(",")
  );

  const csvContent = [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function extractPersonName(user: any, fallbackShopName?: string): string {
  if (!user) return "Admin";
  if (user.ownerName) return user.ownerName;
  if (user.operatorName) return user.operatorName;
  if (user.cashierName) return user.cashierName;

  const shopWords = [
    "shop",
    "store",
    "enterprise",
    "trader",
    "traders",
    "ltd",
    "limited",
    "pos",
    "mart",
    "center",
    "centre",
    "hardware",
    "pharmacy",
    "corp",
    "corporation",
    "inc",
    "co",
    "company",
  ];

  const rawName = (user.name || "").trim();
  const rawNameLower = rawName.toLowerCase();
  const isShopName =
    shopWords.some((w) => rawNameLower.includes(w)) ||
    (fallbackShopName ? rawName === fallbackShopName : false);

  // If user.name does not look like a shop name and is not the shop name
  if (rawName && !isShopName) {
    return rawName;
  }

  // Extract from email (e.g. "earbaj@admin.com" -> "Earbaj", "john.doe@gmail.com" -> "John Doe")
  if (user.email) {
    const prefix = user.email.split("@")[0] || "";
    const clean = prefix.replace(/[._-]/g, " ").replace(/\d+/g, "").trim();
    if (clean) {
      return clean
        .split(" ")
        .filter(Boolean)
        .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
    }
  }

  // If name has shop words like "Earbaj Shop", filter out shop words
  if (rawName) {
    const parts = rawName.split(" ").filter((p: string) => !shopWords.includes(p.toLowerCase()));
    if (parts.length > 0) {
      return parts.join(" ");
    }
  }

  return "Admin";
}
