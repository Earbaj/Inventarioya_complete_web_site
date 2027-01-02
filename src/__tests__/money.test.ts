import { describe, it, expect } from "vitest";
import { toMoney, round2, toQty, formatCurrency } from "@/lib/domain/money";

describe("domain/money", () => {
  describe("toMoney & round2", () => {
    it("handles null, undefined, empty, NaN, and Infinity safely", () => {
      expect(toMoney(null)).toBe(0);
      expect(toMoney(undefined)).toBe(0);
      expect(toMoney("")).toBe(0);
      expect(toMoney("   ")).toBe(0);
      expect(toMoney(NaN)).toBe(0);
      expect(toMoney(Infinity)).toBe(0);
      expect(toMoney(-Infinity)).toBe(0);
      expect(toMoney("not-a-number")).toBe(0);
    });

    it("parses comma-formatted numeric strings and trims whitespace", () => {
      expect(toMoney("1,250.50")).toBe(1250.5);
      expect(toMoney("  10,000.005  ")).toBe(10000.01);
      expect(round2("99.994")).toBe(99.99);
    });

    it("eliminates IEEE-754 drift and -0", () => {
      expect(toMoney(0.1 + 0.2)).toBe(0.3);
      expect(toMoney(1.005)).toBe(1.01);
      expect(Object.is(toMoney(-0), 0)).toBe(true);
      expect(Object.is(toMoney(-0.001), 0)).toBe(true);
    });

    it("preserves negative monetary values accurately", () => {
      expect(toMoney(-15.556)).toBe(-15.56);
      expect(toMoney("-250.75")).toBe(-250.75);
    });
  });

  describe("toQty", () => {
    it("preserves 3-decimal weights without rounding to 2 decimals", () => {
      expect(toQty(0.125)).toBe(0.125);
      expect(toQty("2.375")).toBe(2.375);
      expect(toQty(0.1 + 0.2)).toBe(0.3);
      expect(toQty(1.2346)).toBe(1.235);
    });

    it("handles invalid inputs and -0 safely", () => {
      expect(toQty(null)).toBe(0);
      expect(toQty("abc")).toBe(0);
      expect(Object.is(toQty(-0.0001), 0)).toBe(true);
    });
  });

  describe("formatCurrency", () => {
    it("formats currency with default BDT symbol and 2 decimal places", () => {
      expect(formatCurrency(1250)).toBe("৳ 1,250.00");
      expect(formatCurrency("49.5", "$")).toBe("$ 49.50");
      expect(formatCurrency(null)).toBe("৳ 0.00");
    });
  });
});
