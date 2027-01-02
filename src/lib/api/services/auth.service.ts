import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import {
  USER_KEY,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredSessionId,
  saveAuthSession,
  clearAuthStorage,
  markLoggingOut,
  isLogoutInProgress,
  getDeviceMetadata,
} from "../authSession";
import {
  ActiveSessionsResponse,
  AuthResponse,
  AuthSession,
  User,
} from "@/types";

export const AuthService = {
  getToken(): string | null {
    return getStoredAccessToken();
  },

  getRefreshToken(): string | null {
    return getStoredRefreshToken();
  },

  getSessionId(): string | null {
    return getStoredSessionId();
  },

  async login(payload: {
    email: string;
    password: string;
    role?: string;
    deviceName?: string;
    platform?: string;
  }): Promise<AuthResponse> {
    const device = getDeviceMetadata();
    const requestPayload = {
      ...payload,
      deviceName: payload.deviceName || device.deviceName,
      platform: payload.platform || device.platform,
    };
    const res = await apiClient.post(ApiEndpoints.login, requestPayload);
    const accessToken = res.data?.accessToken || res.data?.token;
    if (accessToken) {
      saveAuthSession({
        token: res.data?.token || accessToken,
        accessToken,
        refreshToken: res.data?.refreshToken,
        sessionId: res.data?.sessionId,
        user: res.data?.user,
      });
    }
    return res.data;
  },

  async register(payload: any): Promise<AuthResponse> {
    const device = getDeviceMetadata();
    const requestPayload = {
      ...payload,
      deviceName: payload?.deviceName || device.deviceName,
      platform: payload?.platform || device.platform,
    };
    const res = await apiClient.post(ApiEndpoints.register, requestPayload);
    const accessToken = res.data?.accessToken || res.data?.token;
    if (accessToken) {
      saveAuthSession({
        token: res.data?.token || accessToken,
        accessToken,
        refreshToken: res.data?.refreshToken,
        sessionId: res.data?.sessionId,
        user: res.data?.user,
      });
    }
    return res.data;
  },

  async forgotPassword(payload: { email: string }): Promise<{ message: string; success: boolean }> {
    try {
      const res = await apiClient.post(ApiEndpoints.forgotPassword, payload);
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to send OTP. Please try again."));
    }
  },

  async resetPassword(payload: {
    email: string;
    otp: string;
    newPassword: string;
  }): Promise<{ message: string; success: boolean }> {
    try {
      const res = await apiClient.post(ApiEndpoints.resetPassword, {
        email: payload.email.trim(),
        resetCode: payload.otp.trim(),
        newPassword: payload.newPassword,
      });
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to reset password. Please check your OTP."));
    }
  },

  async getMe(): Promise<any> {
    try {
      const res = await apiClient.get(ApiEndpoints.me);
      const data = res.data?.user || res.data;
      if (typeof window !== "undefined" && data && !isLogoutInProgress() && getStoredAccessToken()) {
        const cached = localStorage.getItem(USER_KEY);
        const current = cached ? JSON.parse(cached) : {};
        const merged = {
          ...current,
          ...data,
          shopName: data.shopName || data.name || current.shopName,
        };
        localStorage.setItem(USER_KEY, JSON.stringify(merged));
      }
      return data;
    } catch {
      if (typeof window !== "undefined") {
        const cached = localStorage.getItem(USER_KEY);
        if (cached) return JSON.parse(cached);
      }
      return null;
    }
  },

  getCurrentUser(): User | null {
    if (typeof window === "undefined") return null;
    const str = localStorage.getItem(USER_KEY);
    if (!str) return null;
    try {
      return JSON.parse(str);
    } catch {
      return null;
    }
  },

  async deleteAccount(): Promise<any> {
    try {
      const res = await apiClient.delete(ApiEndpoints.deleteAccount);
      await this.logout();
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to delete account."));
    }
  },

  async updateProfile(payload: {
    name: string;
    phone?: string;
    address?: string;
    logoUrl?: string;
  }): Promise<{ message: string; user: User }> {
    try {
      const requestPayload: Record<string, string> = {
        name: payload.name,
      };
      if (payload.phone !== undefined) requestPayload.phone = payload.phone;
      if (payload.address !== undefined) requestPayload.address = payload.address;
      if (payload.logoUrl !== undefined) requestPayload.logoUrl = payload.logoUrl;

      const res = await apiClient.put(ApiEndpoints.profile, requestPayload);
      const updatedUser = res.data?.user || res.data;
      let mergedUser: User = updatedUser;
      if (typeof window !== "undefined" && updatedUser) {
        const cached = localStorage.getItem(USER_KEY);
        const current = cached ? JSON.parse(cached) : {};
        mergedUser = {
          ...current,
          ...updatedUser,
          shopName: updatedUser.shopName || updatedUser.name || payload.name || current.shopName,
          name: updatedUser.name || payload.name || current.name,
          phone:
            updatedUser.phone !== undefined
              ? updatedUser.phone
              : payload.phone !== undefined
              ? payload.phone
              : current.phone,
          address:
            updatedUser.address !== undefined
              ? updatedUser.address
              : payload.address !== undefined
              ? payload.address
              : current.address,
          logoUrl:
            updatedUser.logoUrl !== undefined
              ? updatedUser.logoUrl
              : payload.logoUrl !== undefined
              ? payload.logoUrl
              : current.logoUrl,
        };
        localStorage.setItem(USER_KEY, JSON.stringify(mergedUser));
      }
      return {
        message: res.data?.message || "Profile updated successfully.",
        user: mergedUser,
      };
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (Array.isArray(err.response?.data?.message)
          ? err.response.data.message.join(", ")
          : null) ||
        err.message ||
        "Failed to update profile";
      throw new Error(msg);
    }
  },

  async logout(): Promise<void> {
    markLoggingOut(true);
    try {
      const refreshToken = getStoredRefreshToken();
      if (refreshToken) {
        await apiClient.post(
          ApiEndpoints.logout,
          { refreshToken },
          { timeout: 5000 }
        );
      }
    } catch {
      // Ignore network/offline errors on logout — local session is always cleared in finally
    } finally {
      clearAuthStorage();
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
  },

  async logoutAll(): Promise<{ message?: string }> {
    markLoggingOut(true);
    try {
      const res = await apiClient.post(ApiEndpoints.logoutAll);
      clearAuthStorage();
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
      return res.data;
    } catch (err) {
      markLoggingOut(false);
      throw err;
    }
  },

  async getSessions(): Promise<ActiveSessionsResponse> {
    const res = await apiClient.get(ApiEndpoints.sessions);
    const payload = res.data?.data || res.data || {};
    const currentSessionId = getStoredSessionId();
    const rawSessions: AuthSession[] = Array.isArray(payload.sessions)
      ? payload.sessions
      : Array.isArray(payload)
      ? payload
      : [];

    const sessions = rawSessions.map((s) => ({
      ...s,
      isCurrent:
        typeof s.isCurrent === "boolean"
          ? s.isCurrent
          : Boolean(currentSessionId && s.id === currentSessionId),
    }));

    return {
      totalActiveDevices:
        typeof payload.totalActiveDevices === "number"
          ? payload.totalActiveDevices
          : sessions.length,
      sessions,
    };
  },

  async revokeSession(sessionId: string): Promise<{ message?: string }> {
    const res = await apiClient.delete(ApiEndpoints.sessionById(sessionId));
    return res.data;
  },
};
