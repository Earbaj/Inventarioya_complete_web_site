import { describe, it, expect } from "vitest";
import { classifyLedgerEntry, computeBalanceDisplay } from "@/lib/domain/ledgerCalc";

describe("domain/ledgerCalc", () => {
  describe("classifyLedgerEntry", () => {
    it("marks sales as debit only", () => {
      expect(classifyLedgerEntry({ type: "sale", amount: 500 })).toEqual({
        debit: 500,
        credit: 0,
        isDebit: true,
        isCredit: false,
        signedAmount: -500,
      });
    });

    it("marks payments and returns as credit only even when amount is negative", () => {
      expect(classifyLedgerEntry({ type: "payment", amount: -300 })).toEqual({
        debit: 0,
        credit: 300,
        isDebit: false,
        isCredit: true,
        signedAmount: 300,
      });
      expect(classifyLedgerEntry({ type: "return", amount: -120 })).toEqual({
        debit: 0,
        credit: 120,
        isDebit: false,
        isCredit: true,
        signedAmount: 120,
      });
    });

    it("classifies opening balance by backend sign convention (negative=Dr, positive=Cr)", () => {
      expect(classifyLedgerEntry({ type: "opening", amount: -1000 })).toEqual({
        debit: 1000,
        credit: 0,
        isDebit: true,
        isCredit: false,
        signedAmount: -1000,
      });
      expect(classifyLedgerEntry({ type: "opening", amount: 500 })).toEqual({
        debit: 0,
        credit: 500,
        isDebit: false,
        isCredit: true,
        signedAmount: 500,
      });
    });

    it("never marks an entry as both debit and credit", () => {
      const cases = [
        { type: "sale", amount: -50 },
        { type: "payment", amount: -50 },
        { type: "return", amount: -50 },
        { type: "opening", amount: 0 },
      ];
      for (const c of cases) {
        const res = classifyLedgerEntry(c);
        expect(res.isDebit && res.isCredit).toBe(false);
      }
    });
  });

  describe("computeBalanceDisplay", () => {
    it("keeps negative balance as DUE (Dr) and positive balance as ADVANCE (Cr)", () => {
      expect(computeBalanceDisplay(-750)).toEqual({
        status: "DUE",
        amount: 750,
        label: "Dr",
        signedBalance: -750,
      });
      expect(computeBalanceDisplay(500)).toEqual({
        status: "ADVANCE",
        amount: 500,
        label: "Cr",
        signedBalance: 500,
      });
      expect(computeBalanceDisplay(0)).toEqual({
        status: "SETTLED",
        amount: 0,
        label: "",
        signedBalance: 0,
      });
      expect(computeBalanceDisplay(null).status).toBe("SETTLED");
    });
  });
});
