import { API_BASE_URL, ensureJson, parseError } from "./apiClient";
import type { RoleType, User } from "../types/auth";

export async function listOrganizationUsers(token: string): Promise<User[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<User[]>(response);
}

export async function inviteOrganizationUser(
  token: string,
  payload: { name: string; email: string; password: string; role: RoleType },
): Promise<User> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/users`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<User>(response);
}

export async function updateOrganizationUser(
  token: string,
  userId: number,
  payload: { name?: string; role?: RoleType },
): Promise<User> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/users/${userId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<User>(response);
}

export async function deleteOrganizationUser(token: string, userId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/users/${userId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    return parseError(response);
  }
}
