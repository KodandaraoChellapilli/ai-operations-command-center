from pydantic import BaseModel, Field


class AgentOrchestrateRequest(BaseModel):
    message: str = Field(min_length=2, max_length=4000)


class AgentOrchestrateResponse(BaseModel):
    selected_agent: str
    response: str
    knowledge_summary: str | None = None
    support_summary: str | None = None
    workflow_summary: str | None = None
    analytics_summary: str | None = None
