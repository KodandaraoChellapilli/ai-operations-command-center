export type AgentCatalogItem = {
  name: string;
  display_name: string;
  description: string;
  status: string;
};

export type AgentRun = {
  id: number;
  organization_id: number;
  requested_by_user_id: number;
  message: string;
  selected_agent: string;
  response: string;
  status: string;
  created_at: string;
};

export type AgentExecutionResponse = {
  selected_agent: string;
  response: string;
  knowledge_summary?: string | null;
  support_summary?: string | null;
  workflow_summary?: string | null;
  analytics_summary?: string | null;
};
