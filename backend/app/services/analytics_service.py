from collections import defaultdict
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.conversation import Conversation
from app.models.document import Document
from app.models.user import User
from app.models.workflow_run import WorkflowRun
from app.schemas.analytics import AnalyticsOverviewResponse, TimeSeriesPoint


class AnalyticsService:
    def __init__(self, db: Session):
        self.db = db

    def get_overview(self, organization_id: int) -> AnalyticsOverviewResponse:
        documents_indexed = (
            self.db.scalar(
                select(func.count(Document.id)).where(
                    Document.company_id == organization_id,
                    Document.status == "indexed",
                )
            )
            or 0
        )
        ai_conversations = (
            self.db.scalar(
                select(func.count(Conversation.id))
                .join(User, User.id == Conversation.user_id)
                .where(User.organization_id == organization_id)
            )
            or 0
        )
        workflow_executions = (
            self.db.scalar(
                select(func.count(WorkflowRun.id))
                .join(User, User.id == WorkflowRun.requested_by_user_id)
                .where(User.organization_id == organization_id)
            )
            or 0
        )
        active_users_30d = (
            self.db.scalar(
                select(func.count(func.distinct(User.id))).where(
                    User.organization_id == organization_id,
                    User.created_at >= datetime.now(UTC) - timedelta(days=30),
                )
            )
            or 0
        )

        start = datetime.now(UTC).date() - timedelta(days=6)
        dates = [(start + timedelta(days=i)).isoformat() for i in range(7)]

        doc_rows = self.db.execute(
            select(func.date(Document.created_at), func.count(Document.id))
            .where(Document.company_id == organization_id)
            .group_by(func.date(Document.created_at))
        ).all()
        conv_rows = self.db.execute(
            select(func.date(Conversation.created_at), func.count(Conversation.id))
            .join(User, User.id == Conversation.user_id)
            .where(User.organization_id == organization_id)
            .group_by(func.date(Conversation.created_at))
        ).all()
        run_rows = self.db.execute(
            select(func.date(WorkflowRun.created_at), func.count(WorkflowRun.id))
            .join(User, User.id == WorkflowRun.requested_by_user_id)
            .where(User.organization_id == organization_id)
            .group_by(func.date(WorkflowRun.created_at))
        ).all()

        def to_series(rows: list[tuple], all_dates: list[str]) -> list[TimeSeriesPoint]:
            bucket = defaultdict(int)
            for day_value, count_value in rows:
                if day_value is None:
                    continue
                bucket[str(day_value)] = int(count_value)
            return [TimeSeriesPoint(date=date_value, value=bucket[date_value]) for date_value in all_dates]

        return AnalyticsOverviewResponse(
            documents_indexed=int(documents_indexed),
            ai_conversations=int(ai_conversations),
            workflow_executions=int(workflow_executions),
            active_users_30d=int(active_users_30d),
            documents_series=to_series(doc_rows, dates),
            conversations_series=to_series(conv_rows, dates),
            workflows_series=to_series(run_rows, dates),
        )
