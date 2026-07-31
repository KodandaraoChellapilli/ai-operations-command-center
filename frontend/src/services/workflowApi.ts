import { API_BASE_URL, ensureJson, parseError } from "./apiClient";
import type { NotificationItem, Ticket, TicketPriority, TicketStatus, WorkflowDefinition, WorkflowRun } from "../types/workflow";

export async function listWorkflowDefinitions(token: string): Promise<WorkflowDefinition[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/definitions`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<WorkflowDefinition[]>(response);
}

export async function createWorkflowDefinition(
  token: string,
  payload: { name: string; trigger: string; action: string; status: string },
): Promise<WorkflowDefinition> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/definitions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<WorkflowDefinition>(response);
}

export async function updateWorkflowDefinition(
  token: string,
  workflowId: number,
  payload: { trigger?: string; action?: string; status?: string },
): Promise<WorkflowDefinition> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/definitions/${workflowId}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<WorkflowDefinition>(response);
}

export async function deleteWorkflowDefinition(token: string, workflowId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/definitions/${workflowId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    return parseError(response);
  }
}

export async function listTickets(token: string): Promise<Ticket[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/tickets`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<Ticket[]>(response);
}

export async function createTicket(
  token: string,
  payload: { title: string; description: string; priority: TicketPriority; assignee_user_id?: number | null },
): Promise<Ticket> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/tickets`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<Ticket>(response);
}

export async function updateTicketStatus(token: string, ticketId: number, status: TicketStatus): Promise<Ticket> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/tickets/${ticketId}/status`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return ensureJson<Ticket>(response);
}

export async function listWorkflowRuns(token: string): Promise<WorkflowRun[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/runs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<WorkflowRun[]>(response);
}

export async function executeWorkflow(
  token: string,
  payload: { workflow_name: string; ticket_id: number },
): Promise<WorkflowRun> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/runs`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return ensureJson<WorkflowRun>(response);
}

export async function listNotifications(token: string): Promise<NotificationItem[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<NotificationItem[]>(response);
}

export async function markNotificationRead(token: string, notificationId: number): Promise<NotificationItem> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/notifications/${notificationId}/read`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<NotificationItem>(response);
}

export async function deleteNotification(token: string, notificationId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/workflows/notifications/${notificationId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    return parseError(response);
  }
}
