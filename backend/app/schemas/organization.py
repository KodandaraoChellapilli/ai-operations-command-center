from datetime import datetime

from pydantic import BaseModel, Field


class OrganizationSettingsResponse(BaseModel):
    id: int
    name: str
    description: str | None
    logo_url: str | None
    subscription_plan: str
    subscription_status: str
    monthly_token_quota: int
    created_at: datetime


class UpdateOrganizationSettingsRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    logo_url: str | None = Field(default=None, max_length=1024)
