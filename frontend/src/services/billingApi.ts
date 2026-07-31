import { API_BASE_URL, ensureJson } from "./apiClient";
import type { BillingSummary } from "../types/organization";

export async function fetchBillingSummary(token: string): Promise<BillingSummary> {
  const response = await fetch(`${API_BASE_URL}/api/v1/billing/summary`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<BillingSummary>(response);
}

export async function updateBillingPlan(
  token: string,
  payload: { subscription_plan: string; subscription_status: string; monthly_token_quota: number },
): Promise<BillingSummary> {
  const response = await fetch(`${API_BASE_URL}/api/v1/billing/plan`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<BillingSummary>(response);
}
