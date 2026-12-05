import {
  downloadStandardInvoicePdf,
  downloadWaybillPdf,
  InvoicePdfParams,
} from "./generateStandardAndWaybillPdf";
import {
  downloadCompactInvoicePdf,
  downloadThermalReceiptPdf,
} from "./generateCompactAndThermalPdf";

export type InvoicePdfMode = "a4" | "compact" | "thermal" | "challan";
export type { InvoicePdfParams };
export {
  downloadStandardInvoicePdf,
  downloadWaybillPdf,
  downloadCompactInvoicePdf,
  downloadThermalReceiptPdf,
};

/**
 * Dispatcher helper: runs the matching jsPDF generator based on selected printMode.
 */
export async function downloadInvoicePdfByMode(
  mode: InvoicePdfMode,
  params: InvoicePdfParams
): Promise<void> {
  if (mode === "challan") return downloadWaybillPdf(params);
  if (mode === "compact") return downloadCompactInvoicePdf(params);
  if (mode === "thermal") return downloadThermalReceiptPdf(params);
  return downloadStandardInvoicePdf(params);
}
