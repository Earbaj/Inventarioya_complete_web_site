import axios, { AxiosInstance, AxiosRequestConfig } from "axios";
import { ApiEndpoints } from "./endpoints";
import { reportApiSuccess, reportApiFailure } from "./serverStatus";
import {
  getStoredAccessToken,
  getStoredRefreshToken,
  saveAuthSession,
  clearAuthStorage,
  redirectToLoginWithExpiry,
  isLoginRedirectInProgress,
  isLogoutInProgress,
  isPublicAuthEndpoint,
  getAuthHeaderFromConfig,
  setAuthHeaderOnConfig,
} from "./authSession";
import { RefreshTokenResponse } from "@/types";
import { IS_DEV, redactSensitiveData, pushApiLog } from "./apiLogger";
import { startSlowRequestTimer, clearSlowRequestTimer } from "./coldStart";

export function extractApiErrorMessage(err: any, fallback: string): string {
  const raw = err?.response?.data?.message || err?.response?.data?.error;
  if (Array.isArray(raw)) return raw.join(", ");
  if (typeof raw === "string" && raw.trim()) return raw;
  return err?.message || fallback;
}

// Single shared refresh promise lock so concurrent 401s trigger only ONE /api/auth/refresh call
let refreshPromise: Promise<string> | null = null;

async function performTokenRefresh(): Promise<string> {
  const tokenBefore = getStoredAccessToken();
  const refreshBefore = getStoredRefreshToken();

  const runRefresh = async (): Promise<string> => {
    if (isLogoutInProgress()) {
      throw new Error("LOGOUT_IN_PROGRESS");
    }

    const latestAccess = getStoredAccessToken();
    const latestRefresh = getStoredRefreshToken();
    if (
      latestAccess &&
      (latestAccess !== tokenBefore ||
        (latestRefresh && latestRefresh !== refreshBefore))
    ) {
      return latestAccess;
    }

    const currentRefreshToken = latestRefresh;
    if (!currentRefreshToken) {
      throw new Error("NO_REFRESH_TOKEN");
    }

    const response = await axios.post<RefreshTokenResponse>(
      ApiEndpoints.refresh,
      { refreshToken: currentRefreshToken },
      {
        timeout: 90000,
        headers: { "Content-Type": "application/json" },
      }
    );

    const data = response.data;
    const newAccessToken = data?.accessToken || data?.token;
    if (!newAccessToken) {
      throw new Error("INVALID_REFRESH_RESPONSE");
    }

    if (isLogoutInProgress()) {
      throw new Error("LOGOUT_IN_PROGRESS");
    }

    saveAuthSession({
      token: data.token || newAccessToken,
      accessToken: newAccessToken,
      refreshToken: data.refreshToken,
      sessionId: data.sessionId,
    });

    if (IS_DEV) {
      pushApiLog({
        id: "log_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
        timestamp: new Date().toLocaleTimeString(),
        method: "POST",
        url: ApiEndpoints.refresh,
        status: response.status,
        responseData: {
          sessionId: data.sessionId,
          expiresIn: data.expiresIn,
          refreshExpiresIn: data.refreshExpiresIn,
        },
      });
    }

    return newAccessToken;
  };

  if (
    typeof navigator !== "undefined" &&
    navigator.locks &&
    typeof navigator.locks.request === "function"
  ) {
    return navigator.locks.request("inventarioya_auth_refresh", runRefresh);
  }

  return runRefresh();
}

// Create Axios Instance with 90s timeout to survive Render free-tier cold starts
export const apiClient: AxiosInstance = axios.create({
  baseURL: ApiEndpoints.baseUrl,
  timeout: 90000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Attach Bearer token (skip public auth routes), cold-start tracker & Log Request
apiClient.interceptors.request.use(
  (config) => {
    const reqConfig = config as any;
    reqConfig.__startTime = Date.now();
    startSlowRequestTimer(reqConfig);

    if (typeof window !== "undefined" && !isPublicAuthEndpoint(config.url)) {
      const token = getStoredAccessToken();
      if (token) {
        setAuthHeaderOnConfig(config, token);
      }
    }

    if (IS_DEV) {
      console.log(
        `%c🚀 [API REQUEST] ${config.method?.toUpperCase()} ${config.url}`,
        "background: #4f46e5; color: white; font-weight: bold; padding: 2px 8px; border-radius: 4px;",
        {
          url: config.url,
          method: config.method,
          headers: redactSensitiveData(config.headers),
          data: redactSensitiveData(config.data),
          params: config.params,
        }
      );
    }

    return config;
  },
  (error) => {
    clearSlowRequestTimer(error?.config);
    if (IS_DEV) {
      console.error(
        "%c[API REQUEST SETUP ERROR]",
        "background: #ef4444; color: white; font-weight: bold; padding: 2px 8px; border-radius: 4px;",
        error
      );
    }
    return Promise.reject(error);
  }
);

// Response Interceptor: Log Response & notify listeners
apiClient.interceptors.response.use(
  (response) => {
    clearSlowRequestTimer(response.config);
    reportApiSuccess();
    const durationMs = Date.now() - ((response.config as any).__startTime || Date.now());

    if (IS_DEV) {
      const safeResponseData = redactSensitiveData(response.data);
      console.log(
        `%c✅ [API RESPONSE SUCCESS] ${response.config.method?.toUpperCase()} ${response.config.url} (${response.status}) [${durationMs}ms]`,
        "background: #10b981; color: white; font-weight: bold; padding: 2px 8px; border-radius: 4px;",
        safeResponseData
      );
      console.log("Response JSON String:", JSON.stringify(safeResponseData, null, 2));

      pushApiLog({
        id: "log_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
        timestamp: new Date().toLocaleTimeString(),
        method: response.config.method?.toUpperCase() || "GET",
        url: response.config.url || "",
        status: response.status,
        requestData: redactSensitiveData(response.config.data),
        responseData: safeResponseData,
        durationMs,
      });
    }

    return response;
  },
  async (error) => {
    clearSlowRequestTimer(error?.config);
    if (
      axios.isCancel(error) ||
      error?.code === "ERR_CANCELED" ||
      error?.name === "CanceledError"
    ) {
      return Promise.reject(error);
    }
    reportApiFailure(error);
    const durationMs = Date.now() - ((error.config as any)?.__startTime || Date.now());

    if (IS_DEV) {
      const safeErrorData = redactSensitiveData(error.response?.data);
      console.error(
        `%c❌ [API RESPONSE ERROR] ${error.config?.method?.toUpperCase()} ${error.config?.url} (${error.response?.status || "NO_RESPONSE"}) [${durationMs}ms]`,
        "background: #ef4444; color: white; font-weight: bold; padding: 2px 8px; border-radius: 4px;",
        {
          status: error.response?.status,
          statusText: error.response?.statusText,
          url: error.config?.url,
          message: error.message,
          responseData: safeErrorData,
        }
      );
      if (error.response?.data) {
        console.error("Error Response JSON String:", JSON.stringify(safeErrorData, null, 2));
      }

      pushApiLog({
        id: "log_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
        timestamp: new Date().toLocaleTimeString(),
        method: error.config?.method?.toUpperCase() || "GET",
        url: error.config?.url || "",
        status: error.response?.status || 0,
        requestData: redactSensitiveData(error.config?.data),
        responseData: safeErrorData,
        error: error.message,
        durationMs,
      });
    }

    const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !isPublicAuthEndpoint(originalRequest.url) &&
      typeof window !== "undefined"
    ) {
      if (isLoginRedirectInProgress() || isLogoutInProgress()) {
        return Promise.reject(error);
      }

      // Already retried once with refreshed token -> unrecoverable, clear & redirect
      if (originalRequest._retry) {
        clearAuthStorage();
        redirectToLoginWithExpiry();
        return Promise.reject(error);
      }

      // Replay immediately if another concurrent request already rotated the accessToken
      const sentAuthHeader = getAuthHeaderFromConfig(originalRequest);
      const latestAccessToken = getStoredAccessToken();
      if (
        latestAccessToken &&
        sentAuthHeader &&
        sentAuthHeader !== `Bearer ${latestAccessToken}`
      ) {
        originalRequest._retry = true;
        setAuthHeaderOnConfig(originalRequest, latestAccessToken);
        return apiClient(originalRequest);
      }

      // Gracefully handle older stored sessions that have no refreshToken
      const refreshToken = getStoredRefreshToken();
      if (!refreshToken) {
        clearAuthStorage();
        redirectToLoginWithExpiry();
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = performTokenRefresh().finally(() => {
            refreshPromise = null;
          });
        }
        const newAccessToken = await refreshPromise;
        setAuthHeaderOnConfig(originalRequest, newAccessToken);
        return apiClient(originalRequest);
      } catch (refreshError: any) {
        const refreshStatus = refreshError?.response?.status;
        const refreshMsg = refreshError?.message;
        if (
          refreshStatus === 401 ||
          refreshStatus === 403 ||
          refreshStatus === 400 ||
          refreshStatus === 404 ||
          refreshMsg === "NO_REFRESH_TOKEN" ||
          refreshMsg === "INVALID_REFRESH_RESPONSE"
        ) {
          clearAuthStorage();
          redirectToLoginWithExpiry();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
