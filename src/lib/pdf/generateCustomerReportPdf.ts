import { Customer, CustomerLedgerEntry } from "@/types";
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

export interface CustomerPdfParams {
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  personName?: string;
  selectedCustomer?: Customer | null;
  ledgerEntries?: CustomerLedgerEntry[];
  financials?: {
    openingBalance: number;
    totalPurchases: number;
    totalPaid: number;
    outstandingDue: number;
    periodLabel: string;
  };
  allCustomers?: Customer[];
  totalOutstandingDue?: number;
}

/**
 * Generates & downloads either a Single Customer Ledger Statement PDF
 * OR the Bulk All-Customers Due Overview PDF using jsPDF + jspdf-autotable.
 */
export async function downloadCustomerStatementPdf(params: CustomerPdfParams): Promise<void> {
  const {
    shopName,
    shopAddress,
    shopPhone,
    personName,
    selectedCustomer,
    ledgerEntries = [],
    financials,
    allCustomers = [],
    totalOutstandingDue = 0,
  } = params;

  const { doc, autoTable } = await createPdfTools();
  const pageWidth = doc.internal.pageSize.getWidth();
  const todayStr = new Date().toISOString().split("T")[0];

  let y = drawCenteredShopHeader(doc, { shopName, shopAddress, shopPhone });

  if (selectedCustomer && financials) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("CUSTOMER ACCOUNT STATEMENT", 14, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text(`Period: ${safePdfText(financials.periodLabel, "All Time")}`, pageWidth - 14, y, {
      align: "right",
    });
    y += 6;

    doc.setFont("helvetica", "bold");
    doc.text(`Customer: ${safePdfText(selectedCustomer.name)}`, 14, y);
    doc.setFont("helvetica", "normal");
    doc.text(`Phone: ${safePdfText(selectedCustomer.phone, "N/A")}`, pageWidth - 14, y, {
      align: "right",
    });
    y += 5;

    if (selectedCustomer.address) {
      doc.text(`Address: ${safePdfText(selectedCustomer.address)}`, 14, y);
      y += 5;
    }

    autoTable(doc, {
      startY: y + 1,
      margin: { left: 14, right: 14 },
      head: [["Opening Balance", "Total Purchases", "Total Paid / Return", "Outstanding Due"]],
      body: [
        [
          formatPdfMoney(financials.openingBalance),
          formatPdfMoney(financials.totalPurchases),
          formatPdfMoney(financials.totalPaid),
          formatPdfMoney(financials.outstandingDue),
        ],
      ],
      theme: "grid",
      styles: { font: "helvetica", fontSize: 9.5, fontStyle: "bold", halign: "center", cellPadding: 3 },
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8.5 },
    });

    const summaryEndY = getLastTableEndY(doc, y + 20) + 5;

    const rows = ledgerEntries.map((entry, idx) => {
      const amtNum = Number(entry.amount || 0);
      const entryType = (entry.type || "").toLowerCase();
      // Mutually exclusive debit/credit classification
      const isCredit = entryType === "return" || entryType === "payment" || (entryType !== "sale" && entryType !== "opening" && amtNum > 0);
      const isDebit = !isCredit && (entryType === "sale" || (entryType === "opening" && amtNum < 0) || amtNum < 0);
      const balNum = Number(entry.newBalance || 0);
      const balLabel =
        balNum < 0
          ? `${formatPdfMoney(Math.abs(balNum))} Dr`
          : balNum > 0
          ? `${formatPdfMoney(balNum)} Cr`
          : "TK 0.00";

      return [
        String(idx + 1),
        formatPdfDate(entry.date),
        safePdfText(entry.type).toUpperCase(),
        safePdfText(entry.description, "-"),
        isDebit ? formatPdfMoney(Math.abs(amtNum)) : "-",
        isCredit ? formatPdfMoney(Math.abs(amtNum)) : "-",
        balLabel,
      ];
    });

    autoTable(doc, {
      startY: summaryEndY,
      margin: { left: 14, right: 14 },
      head: [["#", "Date & Time", "Type", "Description", "Debit", "Credit", "Balance"]],
      body:
        rows.length > 0
          ? rows
          : [["-", "-", "-", "No transactions recorded in this period", "-", "-", formatPdfMoney(financials.outstandingDue)]],
      foot: [
        [
          "",
          "",
          "",
          "PERIOD TOTALS",
          formatPdfMoney(financials.totalPurchases),
          formatPdfMoney(financials.totalPaid),
          formatPdfMoney(financials.outstandingDue),
        ],
      ],
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8, textColor: [15, 23, 42], cellPadding: 2.2 },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right", fontStyle: "bold" },
      },
    });

    const endY = getLastTableEndY(doc, summaryEndY + 20);
    drawBottomSignatures(doc, "Customer Signature", "Authorized Signature", endY);

    doc.save(`Customer_Statement_${sanitizeFileName(selectedCustomer.name)}_${todayStr}.pdf`);
    return;
  }

  // Bulk Customer Ledger & Due Report
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("CUSTOMER LEDGER & DUE REPORT", 14, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Date: ${formatPdfDate(new Date().toISOString())} | By: ${safePdfText(personName, "Admin")}`,
    pageWidth - 14,
    y,
    { align: "right" }
  );
  y += 6;

  const bulkRows = allCustomers.map((c, idx) => {
    const rawBal =
      (c as any).closingBalance ?? (c as any).currentBalance ?? (c as any).balance ?? 0;
    const bal = Number(rawBal);
    const due = bal < 0 ? Math.abs(bal) : Number((c as any).totalDue ?? (c as any).dueBalance ?? 0);
    return [
      String(idx + 1),
      safePdfText(c.name),
      safePdfText(c.phone, "N/A"),
      safePdfText(c.address, "N/A"),
      formatPdfMoney(c.openingBalance || 0),
      formatPdfMoney(due),
      due > 0 ? "DUE" : "CLEARED",
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["#", "Customer Name", "Phone", "Address", "Opening Bal", "Due", "Status"]],
    body: bulkRows,
    foot: [["", "", "", "", "TOTAL DUE", formatPdfMoney(totalOutstandingDue), `${allCustomers.length} listed`]],
    theme: "grid",
    styles: { font: "helvetica", fontSize: 8.2, cellPadding: 2.3 },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      4: { halign: "right" },
      5: { halign: "right", fontStyle: "bold" },
      6: { halign: "center", cellWidth: 20 },
    },
  });

  const endY = getLastTableEndY(doc, y + 25);
  drawBottomSignatures(doc, "Prepared By", "Owner Signature", endY);

  doc.save(`Customer_Due_Report_${todayStr}.pdf`);
}
