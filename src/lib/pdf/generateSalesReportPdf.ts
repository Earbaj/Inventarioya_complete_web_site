import { Invoice } from "@/types";
import {
  createPdfTools,
  drawBottomSignatures,
  drawCenteredShopHeader,
  formatPdfDate,
  formatPdfMoney,
  getLastTableEndY,
  safePdfText,
} from "./pdfHelpers";

export interface SalesReportPdfParams {
  invoices: Invoice[];
  totalSalesRevenue: number;
  totalPaidAmount: number;
  totalDueAmount: number;
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  personName?: string;
}

/**
 * Generates & downloads the Executive Sales Summary Report PDF using jsPDF + jspdf-autotable.
 */
export async function downloadSalesReportPdf(params: SalesReportPdfParams): Promise<void> {
  const {
    invoices,
    totalSalesRevenue,
    totalPaidAmount,
    totalDueAmount,
    shopName,
    shopAddress,
    shopPhone,
    personName,
  } = params;

  const { doc, autoTable } = await createPdfTools();
  const pageWidth = doc.internal.pageSize.getWidth();
  const todayStr = new Date().toISOString().split("T")[0];

  // 1. Shop Header
  let y = drawCenteredShopHeader(doc, { shopName, shopAddress, shopPhone });

  // 2. Report Title & Author Row
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("SALES SUMMARY REPORT", 14, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Generated: ${formatPdfDate(new Date().toISOString())} | By: ${safePdfText(
      personName,
      "Admin"
    )}`,
    pageWidth - 14,
    y,
    { align: "right" }
  );
  y += 6;

  // 3. Summary KPI Table
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["Total Invoices", "Total Sales Volume", "Collected (Paid)", "Outstanding Due"]],
    body: [
      [
        String(invoices.length),
        formatPdfMoney(totalSalesRevenue),
        formatPdfMoney(totalPaidAmount),
        formatPdfMoney(totalDueAmount),
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9.5,
      fontStyle: "bold",
      halign: "center",
      cellPadding: 3,
      lineColor: [203, 213, 225],
    },
    headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontSize: 8.5 },
  });

  const kpiEndY = getLastTableEndY(doc, y + 18) + 5;

  // 4. Main Invoices Table
  const rows = invoices.map((inv, idx) => [
    String(idx + 1),
    safePdfText(inv.invoiceNumber || inv.invoiceNo || inv.id),
    formatPdfDate(inv.createdAt || inv.date),
    safePdfText(inv.customerName, "Walk-in"),
    formatPdfMoney(inv.grandTotal),
    formatPdfMoney(inv.paidAmount),
    Number(inv.dueAmount) > 0 ? formatPdfMoney(inv.dueAmount) : "-",
    safePdfText(inv.status, "PAID"),
  ]);

  autoTable(doc, {
    startY: kpiEndY,
    margin: { left: 14, right: 14 },
    head: [["SL", "Invoice #", "Date", "Customer", "Total", "Paid", "Due", "Status"]],
    body: rows,
    foot: [
      [
        "",
        "",
        "",
        "GRAND TOTALS",
        formatPdfMoney(totalSalesRevenue),
        formatPdfMoney(totalPaidAmount),
        formatPdfMoney(totalDueAmount),
        "-",
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      cellPadding: 2.3,
    },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "center", cellWidth: 18 },
    },
  });

  const tableEndY = getLastTableEndY(doc, kpiEndY + 25);
  drawBottomSignatures(doc, "Store Manager Signature", "Auditor / Accountant Signature", tableEndY);

  doc.save(`Sales_Summary_Report_${todayStr}.pdf`);
}
