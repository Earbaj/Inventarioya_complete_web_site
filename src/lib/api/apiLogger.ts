export const IS_DEV = process.env.NODE_ENV !== "production";

const SENSITIVE_KEY_PATTERN =
  /^(authorization|password|newpassword|currentpassword|oldpassword|token|accesstoken|refreshtoken|secret)$/i;

export interface ApiLogEntry {
  id: string;
  timestamp: string;
  method: string;
  url: string;
  status?: number;
  requestHeaders?: any;
  requestData?: any;
  responseData?: any;
  error?: string;
  durationMs?: number;
}

export const apiLogs: ApiLogEntry[] = [];
const logListeners: ((logs: ApiLogEntry[]) => void)[] = [];

export function subscribeToApiLogs(listener: (logs: ApiLogEntry[]) => void) {
  logListeners.push(listener);
  listener([...apiLogs]);
  return () => {
    const idx = logListeners.indexOf(listener);
    if (idx !== -1) logListeners.splice(idx, 1);
  };
}

export function clearApiLogs() {
  apiLogs.length = 0;
  notifyLogListeners();
}

function notifyLogListeners() {
  logListeners.forEach((fn) => fn([...apiLogs]));
}

export function pushApiLog(entry: ApiLogEntry) {
  apiLogs.unshift(entry);
  if (apiLogs.length > 60) apiLogs.pop();
  notifyLogListeners();
}

export function redactSensitiveData(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return redactSensitiveData(parsed, seen);
      } catch {
        if (/password|token|authorization/i.test(value)) {
          return "[REDACTED]";
        }
      }
    }
    return value;
  }

  if (typeof value !== "object") return value;

  // Handle AxiosHeaders or objects exposing toJSON()
  const rawObj = value as any;
  if (typeof rawObj.toJSON === "function" && !(value instanceof Date)) {
    try {
      const jsonVal = rawObj.toJSON();
      if (jsonVal && typeof jsonVal === "object" && jsonVal !== value) {
        return redactSensitiveData(jsonVal, seen);
      }
    } catch {
      // Fall through to standard object traversal
    }
  }

  if (value instanceof FormData) {
    return "[FormData]";
  }

  if (seen.has(rawObj)) return "[Circular]";
  seen.add(rawObj);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, seen));
  }

  const redacted: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(rawObj)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      redacted[key] = "[REDACTED]";
    } else {
      redacted[key] = redactSensitiveData(val, seen);
    }
  }
  return redacted;
}
