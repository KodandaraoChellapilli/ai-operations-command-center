import { API_BASE_URL, ensureJson } from "./apiClient";
import type { OrganizationSettings } from "../types/organization";

export async function fetchOrganizationSettings(token: string): Promise<OrganizationSettings> {
  const response = await fetch(`${API_BASE_URL}/api/v1/organization/settings`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<OrganizationSettings>(response);
}

export async function updateOrganizationSettings(
  token: string,
  payload: { name: string; description: string | null; logo_url: string | null },
): Promise<OrganizationSettings> {
  const response = await fetch(`${API_BASE_URL}/api/v1/organization/settings`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<OrganizationSettings>(response);
}
