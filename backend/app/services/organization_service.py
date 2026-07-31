from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.conversation import Conversation
from app.models.document import Document
from app.models.organization import Organization
from app.models.user import User
from app.models.workflow_run import WorkflowRun
from app.schemas.billing import BillingSummaryResponse


class OrganizationService:
    def __init__(self, db: Session):
        self.db = db

    def get_organization(self, organization_id: int) -> Organization:
        organization = self.db.get(Organization, organization_id)
        if organization is None:
            raise LookupError("Organization not found.")
        return organization

    def update_organization(
        self,
        organization_id: int,
        name: str,
        description: str | None,
        logo_url: str | None,
    ) -> Organization:
        organization = self.get_organization(organization_id)
        duplicate = self.db.scalar(
            select(Organization).where(Organization.name == name, Organization.id != organization_id)
        )
        if duplicate:
            raise ValueError("Organization name already exists.")
        organization.name = name
        organization.description = description
        organization.logo_url = logo_url
        self.db.add(organization)
        self.db.commit()
        self.db.refresh(organization)
        return organization

    def update_subscription(
        self,
        organization_id: int,
        plan: str,
        status: str,
        monthly_token_quota: int,
    ) -> Organization:
        organization = self.get_organization(organization_id)
        organization.subscription_plan = plan
        organization.subscription_status = status
        organization.monthly_token_quota = monthly_token_quota
        self.db.add(organization)
        self.db.commit()
        self.db.refresh(organization)
        return organization

    def get_billing_summary(self, organization_id: int) -> BillingSummaryResponse:
        organization = self.get_organization(organization_id)
        start_of_month = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        active_since = datetime.now(UTC) - timedelta(days=30)

        usage_documents_indexed = (
            self.db.scalar(
                select(func.count(Document.id)).where(
                    Document.company_id == organization_id,
                    Document.status == "indexed",
                )
            )
            or 0
        )
        usage_ai_conversations_month = (
            self.db.scalar(
                select(func.count(Conversation.id))
                .join(User, User.id == Conversation.user_id)
                .where(User.organization_id == organization_id, Conversation.created_at >= start_of_month)
            )
            or 0
        )
        usage_workflow_runs_month = (
            self.db.scalar(
                select(func.count(WorkflowRun.id))
                .join(User, User.id == WorkflowRun.requested_by_user_id)
                .where(User.organization_id == organization_id, WorkflowRun.created_at >= start_of_month)
            )
            or 0
        )
        usage_active_users_30d = (
            self.db.scalar(
                select(func.count(func.distinct(User.id))).where(
                    User.organization_id == organization_id,
                    User.created_at >= active_since,
                )
            )
            or 0
        )

        return BillingSummaryResponse(
            organization_id=organization.id,
            organization_name=organization.name,
            subscription_plan=organization.subscription_plan,
            subscription_status=organization.subscription_status,
            payment_provider_status="Not Configured",
            monthly_token_quota=organization.monthly_token_quota,
            usage_documents_indexed=int(usage_documents_indexed),
            usage_ai_conversations_month=int(usage_ai_conversations_month),
            usage_workflow_runs_month=int(usage_workflow_runs_month),
            usage_active_users_30d=int(usage_active_users_30d),
        )
