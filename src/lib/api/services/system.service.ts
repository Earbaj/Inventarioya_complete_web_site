import axios from "axios";
import { ApiEndpoints } from "../endpoints";

let lastHealthPingAt = 0;

export const SystemService = {
  /**
   * Silently pings GET /api/health to wake the Render backend early on mount.
   * Throttled to once every 30s and bypasses auth interceptors & cold-start banner.
   */
  async pingHealth(): Promise<void> {
    if (typeof window === "undefined") return;
    const now = Date.now();
    if (now - lastHealthPingAt < 30000) return;
    lastHealthPingAt = now;
    try {
      await axios.get(ApiEndpoints.health, { timeout: 90000 });
    } catch {
      // Silent background wakeup; never surface errors or trigger 401 redirects
    }
  },
};
