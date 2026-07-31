import { API_BASE_URL, ensureJson } from "./apiClient";
import type { AgentCatalogItem, AgentExecutionResponse, AgentRun } from "../types/agent";

export async function listAgents(token: string): Promise<AgentCatalogItem[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/agents`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<AgentCatalogItem[]>(response);
}

export async function listAgentRuns(token: string): Promise<AgentRun[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/agents/runs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return ensureJson<AgentRun[]>(response);
}

export async function executeAgent(token: string, message: string): Promise<AgentExecutionResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/agents/execute`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  return ensureJson<AgentExecutionResponse>(response);
}
