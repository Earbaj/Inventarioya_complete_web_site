import axios from "axios";
import { ApiEndpoints } from "./endpoints";

export type ServerStatusMode = "online" | "maintenance" | "deploying" | "offline";

export interface ServerStatusState {
  mode: ServerStatusMode;
  message?: string;
  estimatedMinutes?: number | null;
  statusCode?: number;
  updatedAt: number;
}

type ServerStatusListener = (state: ServerStatusState) => void;

let currentState: ServerStatusState = {
  mode: "online",
  updatedAt: Date.now(),
};

let consecutiveOutageCount = 0;
const listeners = new Set<ServerStatusListener>();

function notifyListeners(): void {
  const snapshot = { ...currentState };
  listeners.forEach((listener) => listener(snapshot));
}

function setState(next: ServerStatusState): void {
  const changed =
    currentState.mode !== next.mode ||
    currentState.message !== next.message ||
    currentState.estimatedMinutes !== next.estimatedMinutes ||
    currentState.statusCode !== next.statusCode;

  currentState = next;
  if (changed) {
    notifyListeners();
  }
}

export function getServerStatus(): ServerStatusState {
  return { ...currentState };
}

export function subscribeToServerStatus(listener: ServerStatusListener): () => void {
  listeners.add(listener);
  listener({ ...currentState });
  return () => {
    listeners.delete(listener);
  };
}

export function reportOfflineStatus(isOffline: boolean): void {
  if (isOffline) {
    setState({
      mode: "offline",
      updatedAt: Date.now(),
    });
    return;
  }

  if (currentState.mode === "offline") {
    consecutiveOutageCount = 0;
    setState({
      mode: "online",
      updatedAt: Date.now(),
    });
  }
}

export function reportApiSuccess(): void {
  consecutiveOutageCount = 0;
  if (currentState.mode !== "online") {
    setState({
      mode: "online",
      updatedAt: Date.now(),
    });
  }
}

export function reportApiFailure(error: any): void {
  if (
    axios.isCancel(error) ||
    error?.code === "ERR_CANCELED" ||
    error?.name === "CanceledError"
  ) {
    return;
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    setState({
      mode: "offline",
      updatedAt: Date.now(),
    });
    return;
  }

  const status: number | undefined = error?.response?.status;
  const data: any = error?.response?.data;
  const maintenanceHeader =
    typeof error?.response?.headers?.get === "function"
      ? error.response.headers.get("x-maintenance-mode")
      : error?.response?.headers?.["x-maintenance-mode"];

  // Explicit maintenance response from backend (503 or maintenance flag/header)
  if (
    status === 503 ||
    data?.maintenance === true ||
    data?.status === "maintenance" ||
    String(maintenanceHeader || "").toLowerCase() === "true"
  ) {
    setState({
      mode: "maintenance",
      message: typeof data?.message === "string" && data.message.trim() ? data.message.trim() : undefined,
      estimatedMinutes: typeof data?.estimatedMinutes === "number" ? data.estimatedMinutes : null,
      statusCode: status || 503,
      updatedAt: Date.now(),
    });
    return;
  }

  // Gateway / deploy / unreachable outage detection
  const isGatewayOutage = status === 502 || status === 504;
  const isNetworkOutage =
    !error?.response &&
    (error?.code === "ERR_NETWORK" ||
      error?.code === "ECONNABORTED" ||
      error?.message === "Network Error");

  if (isGatewayOutage || isNetworkOutage) {
    consecutiveOutageCount += 1;
    if (isGatewayOutage || consecutiveOutageCount >= 2) {
      setState({
        mode: "deploying",
        statusCode: status || 0,
        updatedAt: Date.now(),
      });
    }
    return;
  }

  // Server responded with a normal HTTP status (400/401/403/404/422/429/500, etc.)
  consecutiveOutageCount = 0;
}

export async function checkServerHealth(): Promise<boolean> {
  if (typeof window === "undefined") return true;

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    reportOfflineStatus(true);
    return false;
  }

  try {
    const res = await axios.get(ApiEndpoints.health, { timeout: 15000 });
    const data: any = res.data;

    if (data?.maintenance === true || data?.status === "maintenance") {
      setState({
        mode: "maintenance",
        message: typeof data?.message === "string" && data.message.trim() ? data.message.trim() : undefined,
        estimatedMinutes: typeof data?.estimatedMinutes === "number" ? data.estimatedMinutes : null,
        statusCode: res.status,
        updatedAt: Date.now(),
      });
      return false;
    }

    reportApiSuccess();
    return true;
  } catch (err) {
    reportApiFailure(err);
    return false;
  }
}
