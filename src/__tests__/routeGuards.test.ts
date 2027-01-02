import { describe, it, expect } from "vitest";
import {
  ADMIN_ONLY_ROUTES,
  RESTRICTED_FREE_ROUTES,
  isAdminOnlyRoute,
  isRestrictedFreeRoute,
  hasPermission,
} from "@/lib/auth/routeGuards";

describe("auth/routeGuards", () => {
  describe("isAdminOnlyRoute", () => {
    it("matches exact and nested admin-only routes", () => {
      for (const route of ADMIN_ONLY_ROUTES) {
        expect(isAdminOnlyRoute(route)).toBe(true);
        expect(isAdminOnlyRoute(`${route}/details`)).toBe(true);
      }
    });

    it("does not match shared dashboard routes or partial prefix collisions", () => {
      expect(isAdminOnlyRoute("/dashboard")).toBe(false);
      expect(isAdminOnlyRoute("/dashboard/pos")).toBe(false);
      expect(isAdminOnlyRoute("/dashboard/sales")).toBe(false);
      expect(isAdminOnlyRoute("/dashboard/inventory")).toBe(false);
      expect(isAdminOnlyRoute("/dashboard/customers")).toBe(false);
      expect(isAdminOnlyRoute("/dashboard/settings")).toBe(false);
      expect(isAdminOnlyRoute("/dashboard/staffing")).toBe(false);
    });
  });

  describe("isRestrictedFreeRoute", () => {
    it("matches exact and nested free-tier restricted routes", () => {
      for (const route of RESTRICTED_FREE_ROUTES) {
        expect(isRestrictedFreeRoute(route)).toBe(true);
        expect(isRestrictedFreeRoute(`${route}/edit`)).toBe(true);
      }
    });

    it("allows free-tier core routes", () => {
      expect(isRestrictedFreeRoute("/dashboard")).toBe(false);
      expect(isRestrictedFreeRoute("/dashboard/pos")).toBe(false);
      expect(isRestrictedFreeRoute("/dashboard/inventory")).toBe(false);
      expect(isRestrictedFreeRoute("/dashboard/customers")).toBe(false);
      expect(isRestrictedFreeRoute("/dashboard/subscriptions")).toBe(false);
      expect(isRestrictedFreeRoute("/dashboard/trash-bin")).toBe(false);
    });
  });

  describe("hasPermission", () => {
    it("returns false for null/undefined user (fail-closed)", () => {
      expect(hasPermission(null, "canViewBuyPrice")).toBe(false);
      expect(hasPermission(undefined, "canProcessReturn")).toBe(false);
    });

    it("grants all permissions to admin and superadmin roles", () => {
      expect(hasPermission({ role: "admin" }, "canViewBuyPrice")).toBe(true);
      expect(hasPermission({ role: "superadmin" }, "canExportExcel")).toBe(true);
    });

    it("enforces fail-closed explicit permissions for managers", () => {
      const manager = {
        role: "manager" as const,
        permissions: {
          canViewBuyPrice: false,
          canProcessReturn: true,
        },
      };
      expect(hasPermission(manager, "canProcessReturn")).toBe(true);
      expect(hasPermission(manager, "canViewBuyPrice")).toBe(false);
      expect(hasPermission(manager, "canExportExcel")).toBe(false);
      expect(hasPermission({ role: "manager" }, "canEditCustomers")).toBe(false);
    });
  });
});
