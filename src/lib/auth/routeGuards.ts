import type { User, UserPermissions } from "@/types";

export const RESTRICTED_FREE_ROUTES = [
  "/dashboard/ai-advisor",
  "/dashboard/categories",
  "/dashboard/suppliers",
  "/dashboard/expenses",
  "/dashboard/branches",
  "/dashboard/trash",
] as const;

export const ADMIN_ONLY_ROUTES = [
  "/dashboard/suppliers",
  "/dashboard/expenses",
  "/dashboard/branches",
  "/dashboard/staff",
  "/dashboard/ai-advisor",
  "/dashboard/trash",
  "/dashboard/subscriptions",
] as const;

function matchesRoutePrefix(pathname: string, routes: readonly string[]): boolean {
  if (!pathname) return false;
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export function isRestrictedFreeRoute(pathname: string): boolean {
  return matchesRoutePrefix(pathname, RESTRICTED_FREE_ROUTES);
}

export function isAdminOnlyRoute(pathname: string): boolean {
  return matchesRoutePrefix(pathname, ADMIN_ONLY_ROUTES);
}

/**
 * Fail-closed RBAC permission check.
 * - Returns `false` when user is missing.
 * - Returns `true` for `admin` and `superadmin`.
 * - For `manager` (or any other role), only returns `true` when explicitly granted.
 */
export function hasPermission(
  user: Pick<User, "role" | "permissions"> | null | undefined,
  permission: keyof UserPermissions | string
): boolean {
  if (!user) return false;
  const role = String(user.role || "").toLowerCase();
  if (role === "admin" || role === "superadmin") return true;

  const perms = user.permissions;
  if (!perms) return false;
  if (Array.isArray(perms)) {
    return perms.includes(String(permission));
  }
  return perms[String(permission)] === true;
}
