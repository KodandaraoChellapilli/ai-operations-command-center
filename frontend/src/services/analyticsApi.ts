import { API_BASE_URL, ensureJson } from "./apiClient";
import type { AnalyticsOverview } from "../types/analytics";

export async function fetchAnalyticsOverview(token: string): Promise<AnalyticsOverview> {
  const response = await fetch(`${API_BASE_URL}/api/v1/analytics/overview`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<AnalyticsOverview>(response);
}
