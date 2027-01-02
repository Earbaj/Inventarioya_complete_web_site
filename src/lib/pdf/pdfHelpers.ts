import type { jsPDF as JsPDFType, jsPDFOptions } from "jspdf";
import { toMoney } from "@/lib/utils";

/**
 * Dynamically imports jsPDF and jspdf-autotable in the browser.
 * Using dynamic import keeps Next.js SSR safe and avoids large initial bundle sizes.
 */
export async function createPdfTools(options?: jsPDFOptions) {
  const [{ default: JsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new JsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    ...options,
  });

  const autoTable = autoTableModule.default || autoTableModule.autoTable;
  return { doc, autoTable };
}

/**
 * Formats numbers cleanly for PDF output: e.g., 1944 -> "TK 1,944.00"
 * Note: Uses ASCII "TK" so built-in Helvetica font renders without glyph issues.
 */
export function formatPdfMoney(amount: unknown): string {
  const num = toMoney(amount);
  return `TK ${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Formats dates consistently across all PDFs: e.g., "5 November 2026, 08:24 AM"
 */
export function formatPdfDate(dateString?: string): string {
  if (!dateString) return "N/A";
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return String(dateString);
    const day = d.getDate();
    const month = d.toLocaleString("en-US", { month: "long" });
    const year = d.getFullYear();
    const time = d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return `${day} ${month} ${year}, ${time}`;
  } catch {
    return String(dateString);
  }
}

/**
 * Replaces characters unsupported by default jsPDF Helvetica font (like ৳)
 * and trims unsafe whitespace so text never crashes or garbles.
 */
export function safePdfText(value: unknown, fallback: string = "-"): string {
  if (value === null || value === undefined) return fallback;
  const text = String(value).replace(/৳/g, "TK ").trim();
  return text || fallback;
}

/**
 * Sanitizes filenames before triggering browser download.
 */
export function sanitizeFileName(name: string): string {
  const cleaned = (name || "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || "document";
}

/**
 * Draws the centered Shop Header (Name, Address, Phone) and a crisp horizontal divider line.
 * Returns the next available Y coordinate for subsequent sections.
 */
export function drawCenteredShopHeader(
  doc: JsPDFType,
  shop: { shopName: string; shopAddress?: string; shopPhone?: string }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  let y = 18;

  // 1. Shop Name (Bold Title)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(safePdfText(shop.shopName, "Inventarioya Store"), centerX, y, {
    align: "center",
  });
  y += 6;

  // 2. Shop Address (Optional)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  if (shop.shopAddress) {
    doc.text(safePdfText(shop.shopAddress), centerX, y, { align: "center" });
    y += 5;
  }

  // 3. Shop Phone (Optional)
  if (shop.shopPhone) {
    doc.text(`Phone: ${safePdfText(shop.shopPhone)}`, centerX, y, {
      align: "center",
    });
    y += 5;
  }

  // 4. Full-Width Dividing Line
  y += 2;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(14, y, pageWidth - 14, y);

  return y + 7;
}

/**
 * Draws two centered signature lines at the bottom of the current page
 * (automatically adds a new page if the table ends too close to the footer).
 */
export function drawBottomSignatures(
  doc: JsPDFType,
  leftLabel: string = "Customer Signature",
  rightLabel: string = "Owner Signature",
  minContentEndY: number = 0
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let signatureY = pageHeight - 22;

  // If content ended below signature area, add a fresh page so lines never overlap
  if (minContentEndY > signatureY - 12) {
    doc.addPage();
    signatureY = pageHeight - 22;
  }

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);

  // Left Signature
  const leftLineStart = 18;
  const leftLineEnd = 68;
  doc.line(leftLineStart, signatureY, leftLineEnd, signatureY);
  doc.text(leftLabel, (leftLineStart + leftLineEnd) / 2, signatureY + 5, {
    align: "center",
  });

  // Right Signature
  const rightLineStart = pageWidth - 68;
  const rightLineEnd = pageWidth - 18;
  doc.line(rightLineStart, signatureY, rightLineEnd, signatureY);
  doc.text(rightLabel, (rightLineStart + rightLineEnd) / 2, signatureY + 5, {
    align: "center",
  });
}

/**
 * Returns the final Y coordinate after jspdf-autotable finishes drawing.
 */
export function getLastTableEndY(doc: JsPDFType, fallbackY: number): number {
  const lastTable = (doc as any).lastAutoTable;
  return typeof lastTable?.finalY === "number" ? lastTable.finalY : fallbackY;
}
