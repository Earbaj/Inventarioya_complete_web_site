import { describe, it, expect, beforeEach } from "vitest";
import {
  TOKEN_KEY,
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  SESSION_ID_KEY,
  USER_KEY,
  saveAuthSession,
  clearAuthStorage,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredSessionId,
  markLoggingOut,
  isLogoutInProgress,
  isPublicAuthEndpoint,
} from "@/lib/api/authSession";
import type { User } from "@/types";

const mockUser: User = {
  id: "u1",
  name: "Test Shop",
  email: "test@example.com",
  role: "admin",
  subscriptionTier: "premium",
};

describe("api/authSession", () => {
  beforeEach(() => {
    markLoggingOut(false);
    clearAuthStorage();
  });

  it("persists dual-token session and leaves cached user intact on refresh", () => {
    saveAuthSession({
      token: "legacy-tok",
      accessToken: "acc-1",
      refreshToken: "ref-1",
      sessionId: "sess-1",
      user: mockUser,
    });

    expect(getStoredAccessToken()).toBe("acc-1");
    expect(getStoredRefreshToken()).toBe("ref-1");
    expect(getStoredSessionId()).toBe("sess-1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("legacy-tok");
    expect(JSON.parse(localStorage.getItem(USER_KEY) || "null")).toEqual(mockUser);

    // Token refresh payload omits user — existing user cache must remain intact
    saveAuthSession({ accessToken: "acc-2", refreshToken: "ref-2" });
    expect(getStoredAccessToken()).toBe("acc-2");
    expect(getStoredRefreshToken()).toBe("ref-2");
    expect(JSON.parse(localStorage.getItem(USER_KEY) || "null")).toEqual(mockUser);
  });

  it("clears all auth storage keys and cookie", () => {
    saveAuthSession({
      accessToken: "acc-1",
      refreshToken: "ref-1",
      sessionId: "sess-1",
      user: mockUser,
    });
    clearAuthStorage();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_ID_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    expect(document.cookie).not.toContain("inventarioya_auth_token=acc-1");
  });

  it("prevents saving session while logout is in progress", () => {
    markLoggingOut(true);
    expect(isLogoutInProgress()).toBe(true);

    saveAuthSession({
      accessToken: "should-not-save",
      refreshToken: "ref-ignored",
      user: mockUser,
    });

    expect(getStoredAccessToken()).toBeNull();
    expect(getStoredRefreshToken()).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
  });

  it("classifies public vs authenticated endpoints accurately", () => {
    expect(isPublicAuthEndpoint("/api/auth/login")).toBe(true);
    expect(isPublicAuthEndpoint("https://example.com/api/auth/register?foo=1")).toBe(true);
    expect(isPublicAuthEndpoint("/api/auth/refresh")).toBe(true);
    expect(isPublicAuthEndpoint("/api/auth/logout")).toBe(true);
    expect(isPublicAuthEndpoint("/api/auth/forgot-password")).toBe(true);
    expect(isPublicAuthEndpoint("/api/auth/reset-password")).toBe(true);
    expect(isPublicAuthEndpoint("/api/health")).toBe(true);

    // Authenticated routes must NOT be treated as public
    expect(isPublicAuthEndpoint("/api/auth/logout-all")).toBe(false);
    expect(isPublicAuthEndpoint("/api/auth/sessions")).toBe(false);
    expect(isPublicAuthEndpoint("/api/auth/me")).toBe(false);
    expect(isPublicAuthEndpoint("/api/auth/account")).toBe(false);
    expect(isPublicAuthEndpoint("/api/items")).toBe(false);
  });
});
