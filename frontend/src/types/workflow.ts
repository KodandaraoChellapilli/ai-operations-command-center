export type WorkflowDefinition = {
  id: number;
  organization_id: number;
  name: string;
  trigger: string;
  action: string;
  status: string;
  is_system: boolean;
  created_at: string;
};

export type WorkflowRun = {
  id: number;
  workflow_id: number;
  ticket_id: number;
  status: string;
  current_step: string;
  created_at: string;
  updated_at: string;
};

export type TicketPriority = "low" | "medium" | "high";
export type TicketStatus = "open" | "in_progress" | "waiting_approval" | "approved" | "rejected" | "resolved";

export type Ticket = {
  id: number;
  organization_id: number;
  created_by_user_id: number;
  assignee_user_id: number | null;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
};

export type NotificationItem = {
  id: number;
  organization_id: number;
  user_id: number | null;
  channel: string;
  message: string;
  status: string;
  created_at: string;
};
