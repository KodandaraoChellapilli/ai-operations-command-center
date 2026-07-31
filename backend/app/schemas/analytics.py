from pydantic import BaseModel


class TimeSeriesPoint(BaseModel):
    date: str
    value: int


class AnalyticsOverviewResponse(BaseModel):
    documents_indexed: int
    ai_conversations: int
    workflow_executions: int
    active_users_30d: int
    documents_series: list[TimeSeriesPoint]
    conversations_series: list[TimeSeriesPoint]
    workflows_series: list[TimeSeriesPoint]
