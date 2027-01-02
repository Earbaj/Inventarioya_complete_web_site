import { Invoice } from "@/types";
import {
  createPdfTools,
  drawBottomSignatures,
  drawCenteredShopHeader,
  formatPdfDate,
  formatPdfMoney,
  getLastTableEndY,
  safePdfText,
  sanitizeFileName,
} from "./pdfHelpers";

export interface InvoicePdfParams {
  invoice: Invoice;
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  shopEmail?: string;
  displayCashier?: string;
  discountVal?: number;
}

/**
 * Shared 2-row metadata block for Standard A4 Invoice and Delivery Challan / Waybill.
 */
function drawInvoiceMetadataRows(
  doc: any,
  startY: number,
  leftTitle: string,
  dateStr: string,
  customerName: string,
  customerPhone: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const rightX = pageWidth - 14;
  let y = startY;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(leftTitle, 14, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`Date: ${dateStr}`, rightX, y, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Customer Name: ${safePdfText(customerName, "Walk-in Customer")}`, 14, y);

  doc.setFont("helvetica", "normal");
  doc.text(`Phone: ${safePdfText(customerPhone, "N/A")}`, rightX, y, { align: "right" });

  return y + 6;
}

/**
 * Generates & downloads the Standard A4 Invoice PDF using jsPDF + jspdf-autotable.
 * Columns: SL | Description | Qty | Price | Total (no Code column, no Due text).
 */
export async function downloadStandardInvoicePdf(params: InvoicePdfParams): Promise<void> {
  const { invoice, shopName, shopAddress, shopPhone, discountVal } = params;
  const { doc, autoTable } = await createPdfTools();

  const pageWidth = doc.internal.pageSize.getWidth();
  const invNumber = safePdfText(invoice.invoiceNumber || invoice.invoiceNo || invoice.id, "INV");
  const dateText = formatPdfDate(invoice.createdAt || invoice.date);

  let y = drawCenteredShopHeader(doc, { shopName, shopAddress, shopPhone });
  y = drawInvoiceMetadataRows(
    doc,
    y,
    `Invoice #: ${invNumber}`,
    dateText,
    invoice.customerName || "Walk-in Customer",
    invoice.customerPhone || "N/A"
  );

  const tableRows = (invoice.items || []).map((item, idx) => {
    const desc = safePdfText(item.name || item.productName, "Item");
    const qty = Number(item.quantity || 0);
    const unitRate = Number(item.unitPrice ?? item.price ?? 0);
    const lineTotal = Number(item.totalPrice ?? item.total ?? unitRate * qty);
    return [String(idx + 1), desc, String(qty), formatPdfMoney(unitRate), formatPdfMoney(lineTotal)];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["SL", "Description", "Qty", "Price", "Total"]],
    body: tableRows,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      cellPadding: 3,
    },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 14 },
      1: { halign: "left" },
      2: { halign: "center", cellWidth: 18 },
      3: { halign: "right", cellWidth: 32 },
      4: { halign: "right", cellWidth: 34, fontStyle: "bold" },
    },
  });

  const tableEndY = getLastTableEndY(doc, y + 20);
  const pageHeight = doc.internal.pageSize.getHeight();
  let boxY = tableEndY + 5;
  const boxWidth = pageWidth - 28;
  const boxHeight = 25;

  // Add a fresh page if the summary box would overflow the bottom margin
  if (boxY + boxHeight > pageHeight - 16) {
    doc.addPage();
    boxY = 18;
  }

  const subtotalVal = Number(invoice.subtotal || invoice.originalSubtotal || 0);
  const discountNum = Number(discountVal ?? invoice.discount ?? 0);
  const totalAmountVal = Number(invoice.grandTotal ?? subtotalVal - discountNum);

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, boxY, boxWidth, boxHeight, 2, 2, "S");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Subtotal", 18, boxY + 6.5);
  doc.text(formatPdfMoney(subtotalVal), pageWidth - 18, boxY + 6.5, { align: "right" });

  doc.text("Discount", 18, boxY + 13);
  doc.text(discountNum > 0 ? formatPdfMoney(discountNum) : "0.00", pageWidth - 18, boxY + 13, {
    align: "right",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("Total Amount", 18, boxY + 20.5);
  doc.text(formatPdfMoney(totalAmountVal), pageWidth - 18, boxY + 20.5, { align: "right" });

  drawBottomSignatures(doc, "Customer Signature", "Owner Signature", boxY + boxHeight);
  doc.save(`Invoice_${sanitizeFileName(invNumber)}.pdf`);
}

/**
 * Generates & downloads the Waybill / Delivery Challan PDF using jsPDF + jspdf-autotable.
 * Zero financial data — strictly displays SL, Description, Qty, and Total Quantity.
 */
export async function downloadWaybillPdf(params: InvoicePdfParams): Promise<void> {
  const { invoice, shopName, shopAddress, shopPhone } = params;
  const { doc, autoTable } = await createPdfTools();

  const pageWidth = doc.internal.pageSize.getWidth();
  const invNumber = safePdfText(invoice.invoiceNumber || invoice.invoiceNo || invoice.id, "INV");
  const dateText = formatPdfDate(invoice.createdAt || invoice.date);

  let y = drawCenteredShopHeader(doc, { shopName, shopAddress, shopPhone });
  y = drawInvoiceMetadataRows(
    doc,
    y,
    `WAYBILL (Invoice #: ${invNumber})`,
    dateText,
    invoice.customerName || "Walk-in Customer",
    invoice.customerPhone || "N/A"
  );

  const items = invoice.items || [];
  const totalQuantity =
    Math.round(
      (items.reduce((sum, it) => sum + Number(it.quantity || 0), 0) + Number.EPSILON) * 1000
    ) / 1000;
  const tableRows = items.map((item, idx) => [
    String(idx + 1),
    safePdfText(item.name || item.productName, "Item"),
    String(Number(item.quantity || 0)),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["SL", "Description", "Qty"]],
    body: tableRows,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      cellPadding: 3,
    },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 16 },
      1: { halign: "left" },
      2: { halign: "center", cellWidth: 26, fontStyle: "bold" },
    },
  });

  const tableEndY = getLastTableEndY(doc, y + 20);
  const pageHeight = doc.internal.pageSize.getHeight();
  let boxY = tableEndY + 5;
  const boxHeight = 11;

  // Add a fresh page if the total quantity box would overflow the bottom margin
  if (boxY + boxHeight > pageHeight - 16) {
    doc.addPage();
    boxY = 18;
  }

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, boxY, pageWidth - 28, boxHeight, 2, 2, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Total Quantity", 18, boxY + 7);
  doc.text(`${totalQuantity} pcs`, pageWidth - 18, boxY + 7, { align: "right" });

  drawBottomSignatures(doc, "Customer Signature", "Owner Signature", boxY + boxHeight);
  doc.save(`Waybill_${sanitizeFileName(invNumber)}.pdf`);
}
