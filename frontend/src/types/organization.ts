export type OrganizationSettings = {
  id: number;
  name: string;
  description: string | null;
  logo_url: string | null;
  subscription_plan: string;
  subscription_status: string;
  monthly_token_quota: number;
  created_at: string;
};

export type BillingSummary = {
  organization_id: number;
  organization_name: string;
  subscription_plan: string;
  subscription_status: string;
  payment_provider_status: string;
  monthly_token_quota: number;
  usage_documents_indexed: number;
  usage_ai_conversations_month: number;
  usage_workflow_runs_month: number;
  usage_active_users_30d: number;
};
