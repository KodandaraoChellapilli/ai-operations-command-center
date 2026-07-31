import json
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

from sqlalchemy import desc, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.approval import Approval
from app.models.audit_log import AuditLog
from app.models.notification import Notification
from app.models.ticket import Ticket
from app.models.user import User
from app.models.workflow import Workflow
from app.models.workflow_run import WorkflowRun
from app.schemas.workflow import TicketStatus


@dataclass
class WorkflowContext:
    db: Session
    ticket: Ticket
    run: WorkflowRun
    requester: User


class WorkflowHandler(Protocol):
    name: str
    trigger: str
    action: str

    def execute(self, context: WorkflowContext) -> None:
        ...


class TicketTriageWorkflow:
    name = "ticket_triage"
    trigger = "ticket_created"
    action = "classify_priority_assign_owner"

    def execute(self, context: WorkflowContext) -> None:
        ticket = context.ticket
        if ticket.priority == "high":
            ticket.status = TicketStatus.WAITING_APPROVAL.value
            context.run.current_step = "awaiting_approval"
            context.run.status = "waiting_approval"
        else:
            ticket.status = TicketStatus.IN_PROGRESS.value
            context.run.current_step = "active_processing"
            context.run.status = "completed"


class ApprovalGateWorkflow:
    name = "approval_gate"
    trigger = "manual_request"
    action = "create_approval_and_pause"

    def execute(self, context: WorkflowContext) -> None:
        ticket = context.ticket
        ticket.status = TicketStatus.WAITING_APPROVAL.value
        context.run.current_step = "awaiting_approval"
        context.run.status = "waiting_approval"


class ResolutionWorkflow:
    name = "ticket_resolution"
    trigger = "manual_request"
    action = "resolve_and_notify"

    def execute(self, context: WorkflowContext) -> None:
        ticket = context.ticket
        ticket.status = TicketStatus.RESOLVED.value
        context.run.current_step = "resolved"
        context.run.status = "completed"


class WorkflowEngine:
    def __init__(self, db: Session):
        self.db = db
        self.handlers: dict[str, WorkflowHandler] = {}
        self.register_handler(TicketTriageWorkflow())
        self.register_handler(ApprovalGateWorkflow())
        self.register_handler(ResolutionWorkflow())

    def register_handler(self, handler: WorkflowHandler) -> None:
        self.handlers[handler.name] = handler

    def get_registered_workflows(self, organization_id: int) -> list[Workflow]:
        existing = {
            workflow.name: workflow
            for workflow in self.db.scalars(
                select(Workflow).where(Workflow.organization_id == organization_id).order_by(Workflow.created_at)
            )
        }
        for handler in self.handlers.values():
            if handler.name not in existing:
                workflow = Workflow(
                    organization_id=organization_id,
                    name=handler.name,
                    trigger=handler.trigger,
                    action=handler.action,
                    status="active",
                    is_system=True,
                )
                self.db.add(workflow)
                self.db.flush()
                existing[workflow.name] = workflow
        self.db.commit()
        return list(existing.values())

    def create_workflow_definition(
        self,
        user: User,
        name: str,
        trigger: str,
        action: str,
        status: str,
    ) -> Workflow:
        existing = self.db.scalar(
            select(Workflow).where(Workflow.organization_id == user.organization_id, Workflow.name == name)
        )
        if existing:
            raise ValueError("Workflow with this name already exists.")
        workflow = Workflow(
            organization_id=user.organization_id,
            name=name,
            trigger=trigger,
            action=action,
            status=status,
            is_system=False,
        )
        self.db.add(workflow)
        self._audit(user, "workflow", 0, "workflow_created", {"name": name})
        self.db.commit()
        self.db.refresh(workflow)
        return workflow

    def update_workflow_definition(
        self,
        user: User,
        workflow_id: int,
        trigger: str | None,
        action: str | None,
        status: str | None,
    ) -> Workflow:
        workflow = self.db.get(Workflow, workflow_id)
        if workflow is None or workflow.organization_id != user.organization_id:
            raise LookupError("Workflow not found.")
        if workflow.is_system:
            raise PermissionError("System workflows cannot be edited.")
        if trigger:
            workflow.trigger = trigger
        if action:
            workflow.action = action
        if status:
            workflow.status = status
        self.db.add(workflow)
        self._audit(user, "workflow", workflow.id, "workflow_updated", {"status": workflow.status})
        self.db.commit()
        self.db.refresh(workflow)
        return workflow

    def delete_workflow_definition(self, user: User, workflow_id: int) -> None:
        workflow = self.db.get(Workflow, workflow_id)
        if workflow is None or workflow.organization_id != user.organization_id:
            raise LookupError("Workflow not found.")
        if workflow.is_system:
            raise PermissionError("System workflows cannot be deleted.")
        self.db.delete(workflow)
        self._audit(user, "workflow", workflow_id, "workflow_deleted", {"name": workflow.name})
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise ValueError("Workflow cannot be deleted because it has execution history.")

    def create_ticket(
        self,
        user: User,
        title: str,
        description: str,
        priority: str,
        assignee_user_id: int | None = None,
    ) -> Ticket:
        ticket = Ticket(
            organization_id=user.organization_id,
            created_by_user_id=user.id,
            assignee_user_id=assignee_user_id,
            title=title,
            description=description,
            priority=priority,
            status=TicketStatus.OPEN.value,
        )
        self.db.add(ticket)
        self.db.flush()
        self._audit(user, "ticket", ticket.id, "ticket_created", {"priority": priority})
        self._notify(user.organization_id, assignee_user_id, "in_app", f"New ticket created: {title}")
        self.db.commit()
        self.db.refresh(ticket)
        return ticket

    def list_tickets(self, user: User) -> list[Ticket]:
        return list(
            self.db.scalars(
                select(Ticket)
                .where(Ticket.organization_id == user.organization_id)
                .order_by(desc(Ticket.updated_at), desc(Ticket.id))
            )
        )

    def update_ticket_status(self, user: User, ticket_id: int, status: str) -> Ticket:
        ticket = self._get_ticket(user.organization_id, ticket_id)
        restricted_statuses = {
            TicketStatus.APPROVED.value,
            TicketStatus.REJECTED.value,
            TicketStatus.WAITING_APPROVAL.value,
        }
        if status in restricted_statuses:
            raise PermissionError("This status transition must go through the workflow approval process.")

        open_pending_approval = self.db.scalar(
            select(Approval)
            .join(WorkflowRun, WorkflowRun.id == Approval.workflow_run_id)
            .where(WorkflowRun.ticket_id == ticket.id, Approval.status == "pending")
        )
        if open_pending_approval:
            raise PermissionError("Ticket has a pending approval and cannot be updated directly.")

        if user.role not in {"Admin", "Manager"} and ticket.created_by_user_id != user.id and ticket.assignee_user_id != user.id:
            raise PermissionError("You do not have permission to update this ticket status.")

        ticket.status = status
        self.db.add(ticket)
        self._audit(user, "ticket", ticket.id, "status_updated", {"status": status})
        self._notify(user.organization_id, ticket.assignee_user_id, "in_app", f"Ticket #{ticket.id} status changed to {status}")
        self.db.commit()
        self.db.refresh(ticket)
        return ticket

    def trigger_workflow(self, user: User, workflow_name: str, ticket_id: int) -> WorkflowRun:
        workflows = self.get_registered_workflows(user.organization_id)
        workflow = next((item for item in workflows if item.name == workflow_name), None)
        if workflow is None:
            raise ValueError(f"Workflow `{workflow_name}` is not registered.")

        ticket = self._get_ticket(user.organization_id, ticket_id)
        run = WorkflowRun(
            workflow_id=workflow.id,
            ticket_id=ticket.id,
            requested_by_user_id=user.id,
            status="pending",
            current_step="start",
        )
        self.db.add(run)
        self.db.flush()

        handler = self.handlers.get(workflow_name)
        if handler:
            handler.execute(WorkflowContext(db=self.db, ticket=ticket, run=run, requester=user))
        else:
            ticket.status = TicketStatus.IN_PROGRESS.value
            run.current_step = "custom_action_executed"
            run.status = "completed"

        self.db.add(ticket)
        self.db.add(run)

        if run.status == "waiting_approval":
            approver = self._choose_approver(user, exclude_user_id=user.id)
            if approver:
                approval = Approval(workflow_run_id=run.id, approver_user_id=approver.id, status="pending")
                self.db.add(approval)
                self._notify(
                    user.organization_id,
                    approver.id,
                    "in_app",
                    f"Approval required for ticket #{ticket.id} via workflow `{workflow.name}`.",
                )
                self._audit(
                    user,
                    "approval",
                    approval.id if approval.id else 0,
                    "approval_requested",
                    {"workflow_run_id": run.id, "approver_user_id": approver.id},
                )

        self._audit(user, "workflow_run", run.id, "workflow_triggered", {"workflow_name": workflow_name, "ticket_id": ticket.id})
        self.db.commit()
        self.db.refresh(run)
        return run

    def list_workflow_runs(self, user: User) -> list[WorkflowRun]:
        return list(
            self.db.scalars(
                select(WorkflowRun)
                .join(Ticket, Ticket.id == WorkflowRun.ticket_id)
                .where(Ticket.organization_id == user.organization_id)
                .order_by(desc(WorkflowRun.updated_at), desc(WorkflowRun.id))
            )
        )

    def list_pending_approvals(self, user: User) -> list[Approval]:
        return list(
            self.db.scalars(
                select(Approval)
                .where(Approval.approver_user_id == user.id, Approval.status == "pending")
                .order_by(desc(Approval.created_at), desc(Approval.id))
            )
        )

    def decide_approval(self, user: User, approval_id: int, approved: bool, comment: str | None) -> Approval:
        approval = self.db.get(Approval, approval_id)
        if approval is None:
            raise LookupError("Approval not found.")
        if approval.approver_user_id != user.id:
            raise PermissionError("You are not assigned to this approval.")
        if approval.status != "pending":
            raise ValueError("Approval decision has already been recorded.")

        approval.status = "approved" if approved else "rejected"
        approval.comment = comment
        approval.acted_at = datetime.now(UTC)
        self.db.add(approval)

        run = self.db.get(WorkflowRun, approval.workflow_run_id)
        if run is None:
            raise LookupError("Workflow run not found for approval.")
        ticket = self.db.get(Ticket, run.ticket_id)
        if ticket is None:
            raise LookupError("Ticket not found for approval.")

        run.status = "completed" if approved else "rejected"
        run.current_step = "approved" if approved else "rejected"
        ticket.status = TicketStatus.APPROVED.value if approved else TicketStatus.REJECTED.value
        self.db.add(run)
        self.db.add(ticket)

        self._audit(
            user,
            "approval",
            approval.id,
            "approval_decided",
            {"approved": approved, "workflow_run_id": run.id, "ticket_id": ticket.id},
        )
        self._notify(
            ticket.organization_id,
            ticket.created_by_user_id,
            "in_app",
            f"Approval decision for ticket #{ticket.id}: {approval.status}.",
        )
        self.db.commit()
        self.db.refresh(approval)
        return approval

    def list_notifications(self, user: User) -> list[Notification]:
        return list(
            self.db.scalars(
                select(Notification)
                .where(
                    Notification.organization_id == user.organization_id,
                    or_(Notification.user_id.is_(None), Notification.user_id == user.id),
                )
                .order_by(desc(Notification.created_at), desc(Notification.id))
                .limit(200)
            )
        )

    def mark_notification_read(self, user: User, notification_id: int) -> Notification:
        notification = self.db.get(Notification, notification_id)
        if notification is None or notification.organization_id != user.organization_id:
            raise LookupError("Notification not found.")
        if notification.user_id is not None and notification.user_id != user.id and user.role != "Admin":
            raise PermissionError("You do not have permission to update this notification.")
        notification.status = "read"
        self.db.add(notification)
        self.db.commit()
        self.db.refresh(notification)
        return notification

    def delete_notification(self, user: User, notification_id: int) -> None:
        notification = self.db.get(Notification, notification_id)
        if notification is None or notification.organization_id != user.organization_id:
            raise LookupError("Notification not found.")
        if notification.user_id is not None and notification.user_id != user.id and user.role != "Admin":
            raise PermissionError("You do not have permission to delete this notification.")
        self.db.delete(notification)
        self.db.commit()

    def list_audit_logs(self, user: User) -> list[AuditLog]:
        return list(
            self.db.scalars(
                select(AuditLog)
                .where(AuditLog.organization_id == user.organization_id)
                .order_by(desc(AuditLog.created_at), desc(AuditLog.id))
                .limit(500)
            )
        )

    def _get_ticket(self, organization_id: int, ticket_id: int) -> Ticket:
        ticket = self.db.get(Ticket, ticket_id)
        if ticket is None or ticket.organization_id != organization_id:
            raise LookupError("Ticket not found.")
        return ticket

    def _choose_approver(self, user: User, exclude_user_id: int | None = None) -> User | None:
        query = select(User).where(User.organization_id == user.organization_id).order_by(User.id)
        users = list(self.db.scalars(query))
        candidates = [item for item in users if item.role in {"Admin", "Manager"} and item.id != exclude_user_id]
        return candidates[0] if candidates else None

    def _notify(self, organization_id: int, user_id: int | None, channel: str, message: str) -> None:
        notification = Notification(
            organization_id=organization_id,
            user_id=user_id,
            channel=channel,
            message=message,
            status="queued",
        )
        self.db.add(notification)

    def _audit(
        self,
        user: User | None,
        entity_type: str,
        entity_id: int,
        action: str,
        metadata: dict[str, str | int | bool | None] | None = None,
    ) -> None:
        log = AuditLog(
            organization_id=user.organization_id if user else 0,
            performed_by_user_id=user.id if user else None,
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            metadata_json=json.dumps(metadata or {}),
        )
        self.db.add(log)
