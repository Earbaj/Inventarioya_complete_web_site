import { AxiosRequestConfig } from "axios";
import { User } from "@/types";

export const TOKEN_KEY = "inventarioya_auth_token";
export const ACCESS_TOKEN_KEY = "inventarioya_access_token";
export const REFRESH_TOKEN_KEY = "inventarioya_refresh_token";
export const SESSION_ID_KEY = "inventarioya_session_id";
export const USER_KEY = "inventarioya_user";

const AUTH_COOKIE_NAME = "inventarioya_auth_token";
const COOKIE_MAX_AGE_SECONDS = 604800; // 7 days (matches refresh token session window)

function getSecureCookieAttr(): string {
  return typeof window !== "undefined" && window.location.protocol === "https:"
    ? "; Secure"
    : "";
}

let isRedirectingToLogin = false;
let isLoggingOut = false;

export function markLoggingOut(flag: boolean): void {
  isLoggingOut = flag;
}

export function isLogoutInProgress(): boolean {
  return isLoggingOut;
}

/**
 * Returns the active JWT access token.
 * Checks the dedicated `accessToken` key first and falls back to the legacy `token` key.
 */
export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
}

/**
 * Returns the stored 7-day refresh token, or null for older single-token sessions.
 */
export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/**
 * Returns the active server session ID stored on login/register/refresh.
 */
export function getStoredSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SESSION_ID_KEY);
}

/**
 * Persists dual-token credentials (`accessToken`, legacy `token`, `refreshToken`, `sessionId`, and `user`).
 * Safely leaves existing `user` untouched when called from `/api/auth/refresh`.
 */
export function saveAuthSession(data: {
  token?: string;
  accessToken?: string;
  refreshToken?: string;
  sessionId?: string;
  user?: User;
}): void {
  if (typeof window === "undefined" || isLoggingOut) return;

  const access = data.accessToken || data.token;
  if (access) {
    localStorage.setItem(ACCESS_TOKEN_KEY, access);
    localStorage.setItem(TOKEN_KEY, data.token || access);
    document.cookie = `${AUTH_COOKIE_NAME}=${access}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${getSecureCookieAttr()}`;
  }

  if (data.refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
  }

  if (data.sessionId) {
    localStorage.setItem(SESSION_ID_KEY, data.sessionId);
  }

  if (data.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }
}

/**
 * Clears all stored auth tokens, session ID, cached user profile, and auth cookie.
 */
export function clearAuthStorage(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(SESSION_ID_KEY);
  localStorage.removeItem(USER_KEY);
  document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${getSecureCookieAttr()}`;
}

/**
 * Returns whether a login redirect is already in flight to prevent duplicate 401 redirects.
 */
export function isLoginRedirectInProgress(): boolean {
  return isRedirectingToLogin;
}

/**
 * Redirects the browser to `/login?session=expired&redirect=...` once,
 * skipping unauthenticated auth routes to avoid redirect loops.
 */
export function redirectToLoginWithExpiry(): void {
  if (typeof window === "undefined" || isRedirectingToLogin) return;

  const currentPath = window.location.pathname || "/";
  const isAuthPage =
    currentPath === "/login" ||
    currentPath.startsWith("/login/") ||
    currentPath === "/register" ||
    currentPath.startsWith("/register/") ||
    currentPath === "/forgot-password" ||
    currentPath.startsWith("/forgot-password/") ||
    currentPath === "/reset-password" ||
    currentPath.startsWith("/reset-password/");

  if (isAuthPage) return;

  isRedirectingToLogin = true;
  window.location.replace(`/login?session=expired&redirect=${encodeURIComponent(currentPath)}`);

  // Keep guard active long enough for navigation to complete and reset in test environments
  setTimeout(() => {
    isRedirectingToLogin = false;
  }, 5000);
}

/**
 * Identifies public auth & health routes that should NOT trigger 401 refresh loops
 * or carry a stale Authorization header (`/login`, `/register`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`, `/health`).
 * Note: `/logout-all` and `/sessions` require Bearer auth and are NOT matched here.
 */
export function isPublicAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return /\/api\/(auth\/(login|register|refresh|logout|forgot-password|reset-password)|health)(\?|$)/.test(
    url
  );
}

/**
 * Cleanly detects browser and OS from `navigator.userAgent` for multi-device session labels
 * (e.g., "Chrome on Windows", "Safari on macOS", "Firefox on Linux").
 */
export function getDeviceMetadata(): { deviceName: string; platform: "web" } {
  if (typeof navigator === "undefined") {
    return { deviceName: "Web Browser", platform: "web" };
  }

  const ua = navigator.userAgent || "";

  let browser = "Web Browser";
  if (/Edg\//i.test(ua) || /Edge\//i.test(ua)) {
    browser = "Edge";
  } else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) {
    browser = "Opera";
  } else if (/Firefox\//i.test(ua)) {
    browser = "Firefox";
  } else if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) {
    browser = "Chrome";
  } else if (/Safari\//i.test(ua)) {
    browser = "Safari";
  }

  let os = "";
  if (/iPhone/i.test(ua)) {
    os = "iPhone";
  } else if (/iPad/i.test(ua)) {
    os = "iPad";
  } else if (/Android/i.test(ua)) {
    os = "Android";
  } else if (/Windows/i.test(ua)) {
    os = "Windows";
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "macOS";
  } else if (/Linux/i.test(ua)) {
    os = "Linux";
  }

  const deviceName =
    browser !== "Web Browser" && os
      ? `${browser} on ${os}`
      : browser !== "Web Browser"
      ? `${browser} Browser`
      : os
      ? `Web Browser on ${os}`
      : "Web Browser";

  return { deviceName, platform: "web" };
}

/**
 * Extracts Authorization header safely across AxiosHeaders instances and plain objects.
 */
export function getAuthHeaderFromConfig(config: AxiosRequestConfig): string | undefined {
  const headers: any = config.headers;
  if (!headers) return undefined;
  if (typeof headers.get === "function") {
    return headers.get("Authorization") || headers.get("authorization") || undefined;
  }
  return headers.Authorization || headers.authorization || undefined;
}

/**
 * Sets Bearer Authorization header safely across AxiosHeaders instances and plain objects.
 */
export function setAuthHeaderOnConfig(config: AxiosRequestConfig, token: string): void {
  if (!config.headers) {
    config.headers = { Authorization: `Bearer ${token}` };
    return;
  }
  const headers: any = config.headers;
  if (typeof headers.set === "function") {
    headers.set("Authorization", `Bearer ${token}`);
  } else {
    headers.Authorization = `Bearer ${token}`;
  }
}
