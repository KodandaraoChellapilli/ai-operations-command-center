from pydantic import BaseModel, Field


class BillingSummaryResponse(BaseModel):
    organization_id: int
    organization_name: str
    subscription_plan: str
    subscription_status: str
    payment_provider_status: str
    monthly_token_quota: int
    usage_documents_indexed: int
    usage_ai_conversations_month: int
    usage_workflow_runs_month: int
    usage_active_users_30d: int


class UpdateBillingPlanRequest(BaseModel):
    subscription_plan: str = Field(min_length=2, max_length=64)
    subscription_status: str = Field(min_length=2, max_length=64)
    monthly_token_quota: int = Field(gt=0, le=10_000_000)
