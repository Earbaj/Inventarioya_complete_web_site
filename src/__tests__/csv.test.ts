import { describe, it, expect } from "vitest";
import {
  sanitizeCsvCell,
  buildCsvContent,
  normalizeInventoryCsvHeaders,
} from "@/lib/domain/csv";

describe("domain/csv", () => {
  describe("sanitizeCsvCell", () => {
    it("neutralizes spreadsheet formula injection prefixes", () => {
      expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
      expect(sanitizeCsvCell("+1+2")).toBe(`"'+1+2"`);
      expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe(`"'@SUM(A1:A2)"`);
      expect(sanitizeCsvCell("\tfoo")).toBe(`"'\tfoo"`);
      expect(sanitizeCsvCell("\rfoo")).toBe(`"'\rfoo"`);
      expect(sanitizeCsvCell("-SUM(A1)")).toBe(`"'-SUM(A1)"`);
      expect(sanitizeCsvCell("-")).toBe(`"'-"`);
    });

    it("preserves valid negative numbers", () => {
      expect(sanitizeCsvCell(-42.5)).toBe(`"-42.5"`);
      expect(sanitizeCsvCell("-100")).toBe(`"-100"`);
    });

    it("escapes embedded double quotes and stringifies objects", () => {
      expect(sanitizeCsvCell(`Say "hello"`)).toBe(`"Say ""hello"""`);
      expect(sanitizeCsvCell({ a: 1 })).toBe(`"{""a"":1}"`);
      expect(sanitizeCsvCell(null)).toBe(`""`);
    });
  });

  describe("buildCsvContent", () => {
    const sampleRows = [
      { Name: "Mango Juice", CostPrice: 30, SellingPrice: 50, Stock: 10 },
      { Name: "=EVIL", CostPrice: 12, SellingPrice: 20, Stock: -5 },
    ];

    it("omits restricted columns (RBAC CostPrice stripping)", () => {
      const csv = buildCsvContent(sampleRows, { omitColumns: ["CostPrice"] });
      const lines = csv.split("\r\n");
      expect(lines).toHaveLength(3);
      expect(lines[0]).toBe(`"Name","SellingPrice","Stock"`);
      expect(lines[0]).not.toContain("CostPrice");
      expect(lines[1]).toBe(`"Mango Juice","50","10"`);
      expect(lines[2]).toBe(`"'=EVIL","20","-5"`);
    });

    it("returns empty string for empty datasets or all omitted columns", () => {
      expect(buildCsvContent([])).toBe("");
      expect(buildCsvContent(sampleRows, { columns: ["CostPrice"], omitColumns: ["CostPrice"] })).toBe("");
    });
  });

  describe("normalizeInventoryCsvHeaders", () => {
    it("maps common header aliases to canonical inventory field names", () => {
      expect(
        normalizeInventoryCsvHeaders([
          "Product Name",
          "Cost Price",
          "Sell Price",
          "QTY",
          "Reorder Level",
          "CustomCol",
        ])
      ).toEqual([
        "name",
        "buyPrice",
        "sellPrice",
        "stockQuantity",
        "lowStockThreshold",
        "CustomCol",
      ]);
    });
  });
});
