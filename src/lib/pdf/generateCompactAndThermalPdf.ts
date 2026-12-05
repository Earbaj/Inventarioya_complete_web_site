import { InvoicePdfParams } from "./generateStandardAndWaybillPdf";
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

/**
 * Generates & downloads Compact A4 Invoice PDF (includes cashier & customer strip).
 */
export async function downloadCompactInvoicePdf(params: InvoicePdfParams): Promise<void> {
  const { invoice, shopName, shopAddress, shopPhone, displayCashier, discountVal } = params;
  const { doc, autoTable } = await createPdfTools();

  const pageWidth = doc.internal.pageSize.getWidth();
  const invNumber = safePdfText(invoice.invoiceNumber || invoice.invoiceNo || invoice.id, "INV");

  let y = drawCenteredShopHeader(doc, { shopName, shopAddress, shopPhone });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`COMPACT INVOICE #: ${invNumber}`, 14, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Date: ${formatPdfDate(invoice.createdAt || invoice.date)}`, pageWidth - 14, y, {
    align: "right",
  });
  y += 5;

  doc.text(
    `Customer: ${safePdfText(invoice.customerName, "Walk-in")} (${safePdfText(
      invoice.customerPhone,
      "N/A"
    )})`,
    14,
    y
  );
  doc.text(`Served By: ${safePdfText(displayCashier, "Cashier")}`, pageWidth - 14, y, {
    align: "right",
  });
  y += 5;

  const rows = (invoice.items || []).map((item, idx) => {
    const qty = Number(item.quantity || 0);
    const rate = Number(item.unitPrice ?? item.price ?? 0);
    const total = Number(item.totalPrice ?? item.total ?? rate * qty);
    return [
      String(idx + 1),
      safePdfText(item.name || item.productName, "Item"),
      formatPdfMoney(rate),
      String(qty),
      formatPdfMoney(total),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["#", "Item Description", "Unit Price", "Qty", "Total"]],
    body: rows,
    theme: "striped",
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      2: { halign: "right", cellWidth: 28 },
      3: { halign: "center", cellWidth: 16 },
      4: { halign: "right", cellWidth: 30, fontStyle: "bold" },
    },
  });

  const endY = getLastTableEndY(doc, y + 20) + 6;
  const subtotalVal = Number(invoice.subtotal || invoice.originalSubtotal || 0);
  const discountNum = Number(discountVal ?? invoice.discount ?? 0);
  const grandTotalVal = Number(invoice.grandTotal ?? subtotalVal - discountNum);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Subtotal: ${formatPdfMoney(subtotalVal)}`, pageWidth - 14, endY, { align: "right" });
  doc.text(`Discount: ${formatPdfMoney(discountNum)}`, pageWidth - 14, endY + 5, {
    align: "right",
  });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Grand Total: ${formatPdfMoney(grandTotalVal)}`, pageWidth - 14, endY + 11, {
    align: "right",
  });

  drawBottomSignatures(doc, "Customer Signature", "Authorized Signature", endY + 16);
  doc.save(`Compact_Invoice_${sanitizeFileName(invNumber)}.pdf`);
}

/**
 * Generates & downloads an 80mm POS Thermal Receipt PDF using jsPDF + jspdf-autotable.
 */
export async function downloadThermalReceiptPdf(params: InvoicePdfParams): Promise<void> {
  const { invoice, shopName, shopAddress, shopPhone, displayCashier, discountVal } = params;
  const items = invoice.items || [];
  const estimatedHeight = Math.max(135, 95 + items.length * 7);

  const { doc, autoTable } = await createPdfTools({
    format: [80, estimatedHeight],
  });

  const invNumber = safePdfText(invoice.invoiceNumber || invoice.invoiceNo || invoice.id, "INV");
  let y = 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(safePdfText(shopName, "Inventarioya Store").toUpperCase(), 40, y, { align: "center" });
  y += 4.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  if (shopAddress) {
    doc.text(safePdfText(shopAddress), 40, y, { align: "center" });
    y += 3.5;
  }
  if (shopPhone) {
    doc.text(`Tel: ${safePdfText(shopPhone)}`, 40, y, { align: "center" });
    y += 4;
  }

  doc.setFont("helvetica", "bold");
  doc.text("RETAIL POS RECEIPT", 40, y, { align: "center" });
  y += 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(`Invoice: ${invNumber}`, 5, y);
  y += 3.5;
  doc.text(`Date: ${formatPdfDate(invoice.createdAt || invoice.date)}`, 5, y);
  y += 3.5;
  doc.text(`Customer: ${safePdfText(invoice.customerName, "Walk-in")}`, 5, y);
  y += 3.5;
  doc.text(`Cashier: ${safePdfText(displayCashier, "Cashier")}`, 5, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 4, right: 4 },
    head: [["Item", "Qty", "Total"]],
    body: items.map((it) => [
      safePdfText(it.name || it.productName, "Item"),
      String(Number(it.quantity || 0)),
      formatPdfMoney(
        it.totalPrice ?? it.total ?? Number(it.unitPrice ?? it.price ?? 0) * Number(it.quantity || 0)
      ),
    ]),
    theme: "plain",
    styles: { font: "helvetica", fontSize: 7.2, cellPadding: 1.2 },
    headStyles: { fontStyle: "bold", fillColor: [241, 245, 249] },
    columnStyles: {
      1: { halign: "center", cellWidth: 10 },
      2: { halign: "right", cellWidth: 22 },
    },
  });

  const endY = getLastTableEndY(doc, y + 12) + 4;
  const subtotalVal = Number(invoice.subtotal || invoice.originalSubtotal || 0);
  const discountNum = Number(discountVal ?? invoice.discount ?? 0);
  const grandTotalVal = Number(invoice.grandTotal ?? subtotalVal - discountNum);

  doc.setFontSize(8);
  doc.text(`Subtotal: ${formatPdfMoney(subtotalVal)}`, 76, endY, { align: "right" });
  doc.text(`Discount: ${formatPdfMoney(discountNum)}`, 76, endY + 4, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`TOTAL: ${formatPdfMoney(grandTotalVal)}`, 76, endY + 9, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("*** THANK YOU ***", 40, endY + 16, { align: "center" });

  doc.save(`Receipt_${sanitizeFileName(invNumber)}.pdf`);
}
