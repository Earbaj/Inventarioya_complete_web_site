// Track requests exceeding 3s to surface a non-blocking Render cold-start wakeup notice
const COLD_START_THRESHOLD_MS = 3000;
const activeSlowRequestIds = new Set<string>();
const slowRequestListeners: ((isWakingUp: boolean) => void)[] = [];
let slowReqSeq = 0;

function notifySlowRequestListeners() {
  const isWakingUp = activeSlowRequestIds.size > 0;
  slowRequestListeners.forEach((fn) => fn(isWakingUp));
}

export function subscribeToColdStartBanner(listener: (isWakingUp: boolean) => void) {
  slowRequestListeners.push(listener);
  listener(activeSlowRequestIds.size > 0);
  return () => {
    const idx = slowRequestListeners.indexOf(listener);
    if (idx !== -1) slowRequestListeners.splice(idx, 1);
  };
}

export function startSlowRequestTimer(config?: any) {
  if (!config || typeof window === "undefined" || config.__silentHealthCheck) return;
  const reqId = `req_${++slowReqSeq}`;
  config.__reqId = reqId;
  config.__slowTimer = setTimeout(() => {
    activeSlowRequestIds.add(reqId);
    notifySlowRequestListeners();
  }, COLD_START_THRESHOLD_MS);
}

export function clearSlowRequestTimer(config?: any) {
  if (!config) return;
  if (config.__slowTimer) {
    clearTimeout(config.__slowTimer);
    config.__slowTimer = undefined;
  }
  if (config.__reqId && activeSlowRequestIds.delete(config.__reqId)) {
    notifySlowRequestListeners();
  }
}
