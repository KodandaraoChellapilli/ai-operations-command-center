export type TimeSeriesPoint = {
  date: string;
  value: number;
};

export type AnalyticsOverview = {
  documents_indexed: number;
  ai_conversations: number;
  workflow_executions: number;
  active_users_30d: number;
  documents_series: TimeSeriesPoint[];
  conversations_series: TimeSeriesPoint[];
  workflows_series: TimeSeriesPoint[];
};
