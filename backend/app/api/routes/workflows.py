from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user, require_role
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import RoleType
from app.schemas.workflow import (
    ApprovalDecisionRequest,
    ApprovalResponse,
    AuditLogResponse,
    CreateWorkflowDefinitionRequest,
    CreateTicketRequest,
    NotificationResponse,
    TicketResponse,
    TriggerWorkflowRequest,
    UpdateWorkflowDefinitionRequest,
    UpdateTicketStatusRequest,
    WorkflowDefinitionResponse,
    WorkflowRunResponse,
)
from app.services.workflow_engine import WorkflowEngine

router = APIRouter(prefix="/workflows", tags=["workflows"])


@router.get("/definitions", response_model=list[WorkflowDefinitionResponse])
def list_definitions(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[WorkflowDefinitionResponse]:
    engine = WorkflowEngine(db)
    workflows = engine.get_registered_workflows(user.organization_id)
    return [
        WorkflowDefinitionResponse(
            id=workflow.id,
            organization_id=workflow.organization_id,
            name=workflow.name,
            trigger=workflow.trigger,
            action=workflow.action,
            status=workflow.status,
            is_system=workflow.is_system,
            created_at=workflow.created_at,
        )
        for workflow in workflows
    ]


@router.post("/definitions", response_model=WorkflowDefinitionResponse, status_code=status.HTTP_201_CREATED)
def create_definition(
    payload: CreateWorkflowDefinitionRequest,
    user: User = Depends(require_role({RoleType.ADMIN, RoleType.MANAGER})),
    db: Session = Depends(get_db),
) -> WorkflowDefinitionResponse:
    engine = WorkflowEngine(db)
    try:
        workflow = engine.create_workflow_definition(
            user=user,
            name=payload.name,
            trigger=payload.trigger,
            action=payload.action,
            status=payload.status,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return WorkflowDefinitionResponse.model_validate(workflow, from_attributes=True)


@router.patch("/definitions/{workflow_id}", response_model=WorkflowDefinitionResponse)
def update_definition(
    workflow_id: int,
    payload: UpdateWorkflowDefinitionRequest,
    user: User = Depends(require_role({RoleType.ADMIN, RoleType.MANAGER})),
    db: Session = Depends(get_db),
) -> WorkflowDefinitionResponse:
    engine = WorkflowEngine(db)
    try:
        workflow = engine.update_workflow_definition(
            user=user,
            workflow_id=workflow_id,
            trigger=payload.trigger,
            action=payload.action,
            status=payload.status,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    return WorkflowDefinitionResponse.model_validate(workflow, from_attributes=True)


@router.delete("/definitions/{workflow_id}")
def delete_definition(
    workflow_id: int,
    user: User = Depends(require_role({RoleType.ADMIN, RoleType.MANAGER})),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    engine = WorkflowEngine(db)
    try:
        engine.delete_workflow_definition(user=user, workflow_id=workflow_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return {"message": "Workflow deleted successfully."}


@router.post("/tickets", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
def create_ticket(
    payload: CreateTicketRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketResponse:
    engine = WorkflowEngine(db)
    ticket = engine.create_ticket(
        user=user,
        title=payload.title,
        description=payload.description,
        priority=payload.priority.value,
        assignee_user_id=payload.assignee_user_id,
    )
    return TicketResponse.model_validate(ticket, from_attributes=True)


@router.get("/tickets", response_model=list[TicketResponse])
def list_tickets(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[TicketResponse]:
    engine = WorkflowEngine(db)
    tickets = engine.list_tickets(user)
    return [TicketResponse.model_validate(ticket, from_attributes=True) for ticket in tickets]


@router.patch("/tickets/{ticket_id}/status", response_model=TicketResponse)
def update_ticket_status(
    ticket_id: int,
    payload: UpdateTicketStatusRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketResponse:
    engine = WorkflowEngine(db)
    try:
        ticket = engine.update_ticket_status(user=user, ticket_id=ticket_id, status=payload.status.value)
        return TicketResponse.model_validate(ticket, from_attributes=True)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))


@router.post("/runs", response_model=WorkflowRunResponse, status_code=status.HTTP_201_CREATED)
def trigger_workflow(
    payload: TriggerWorkflowRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkflowRunResponse:
    engine = WorkflowEngine(db)
    try:
        run = engine.trigger_workflow(user=user, workflow_name=payload.workflow_name, ticket_id=payload.ticket_id)
        return WorkflowRunResponse.model_validate(run, from_attributes=True)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/runs", response_model=list[WorkflowRunResponse])
def list_workflow_runs(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[WorkflowRunResponse]:
    engine = WorkflowEngine(db)
    runs = engine.list_workflow_runs(user)
    return [WorkflowRunResponse.model_validate(run, from_attributes=True) for run in runs]


@router.get("/approvals/pending", response_model=list[ApprovalResponse])
def list_pending_approvals(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ApprovalResponse]:
    engine = WorkflowEngine(db)
    approvals = engine.list_pending_approvals(user)
    return [ApprovalResponse.model_validate(approval, from_attributes=True) for approval in approvals]


@router.post("/approvals/{approval_id}/decision", response_model=ApprovalResponse)
def decide_approval(
    approval_id: int,
    payload: ApprovalDecisionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalResponse:
    engine = WorkflowEngine(db)
    try:
        approval = engine.decide_approval(
            user=user,
            approval_id=approval_id,
            approved=payload.approved,
            comment=payload.comment,
        )
        return ApprovalResponse.model_validate(approval, from_attributes=True)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/notifications", response_model=list[NotificationResponse])
def list_notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NotificationResponse]:
    engine = WorkflowEngine(db)
    notifications = engine.list_notifications(user)
    return [NotificationResponse.model_validate(item, from_attributes=True) for item in notifications]


@router.patch("/notifications/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    engine = WorkflowEngine(db)
    try:
        notification = engine.mark_notification_read(user=user, notification_id=notification_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    return NotificationResponse.model_validate(notification, from_attributes=True)


@router.delete("/notifications/{notification_id}")
def delete_notification(
    notification_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    engine = WorkflowEngine(db)
    try:
        engine.delete_notification(user=user, notification_id=notification_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    return {"message": "Notification deleted successfully."}


@router.get("/audit-logs", response_model=list[AuditLogResponse])
def list_audit_logs(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AuditLogResponse]:
    engine = WorkflowEngine(db)
    logs = engine.list_audit_logs(user)
    return [AuditLogResponse.model_validate(log, from_attributes=True) for log in logs]
