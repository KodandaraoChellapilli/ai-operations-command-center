from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field


class TicketPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class TicketStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    WAITING_APPROVAL = "waiting_approval"
    APPROVED = "approved"
    REJECTED = "rejected"
    RESOLVED = "resolved"


class CreateTicketRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: str = Field(min_length=3, max_length=4000)
    priority: TicketPriority = TicketPriority.MEDIUM
    assignee_user_id: int | None = None


class UpdateTicketStatusRequest(BaseModel):
    status: TicketStatus


class TicketResponse(BaseModel):
    id: int
    organization_id: int
    created_by_user_id: int
    assignee_user_id: int | None
    title: str
    description: str
    priority: TicketPriority
    status: TicketStatus
    created_at: datetime
    updated_at: datetime


class TriggerWorkflowRequest(BaseModel):
    workflow_name: str = Field(min_length=2, max_length=255)
    ticket_id: int


class WorkflowRunResponse(BaseModel):
    id: int
    workflow_id: int
    ticket_id: int
    status: str
    current_step: str
    created_at: datetime
    updated_at: datetime


class ApprovalDecisionRequest(BaseModel):
    approved: bool
    comment: str | None = Field(default=None, max_length=2000)


class ApprovalResponse(BaseModel):
    id: int
    workflow_run_id: int
    approver_user_id: int
    status: str
    comment: str | None
    acted_at: datetime | None
    created_at: datetime


class NotificationResponse(BaseModel):
    id: int
    organization_id: int
    user_id: int | None
    channel: str
    message: str
    status: str
    created_at: datetime


class AuditLogResponse(BaseModel):
    id: int
    organization_id: int
    performed_by_user_id: int | None
    entity_type: str
    entity_id: int
    action: str
    metadata_json: str | None
    created_at: datetime


class WorkflowDefinitionResponse(BaseModel):
    id: int
    organization_id: int
    name: str
    trigger: str
    action: str
    status: str
    is_system: bool
    created_at: datetime


class CreateWorkflowDefinitionRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    trigger: str = Field(min_length=2, max_length=128)
    action: str = Field(min_length=2, max_length=4000)
    status: str = Field(default="active", min_length=2, max_length=64)


class UpdateWorkflowDefinitionRequest(BaseModel):
    trigger: str | None = Field(default=None, min_length=2, max_length=128)
    action: str | None = Field(default=None, min_length=2, max_length=4000)
    status: str | None = Field(default=None, min_length=2, max_length=64)
