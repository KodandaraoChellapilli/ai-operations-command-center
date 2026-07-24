from typing import TypedDict


class AgentState(TypedDict, total=False):
    message: str
    organization_id: int
    selected_agent: str
    final_response: str
    knowledge_summary: str
    support_summary: str
    workflow_summary: str
    analytics_summary: str
