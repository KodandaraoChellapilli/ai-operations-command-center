from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.agents.orchestrator import AgentOrchestrator
from app.models.agent_run import AgentRun
from app.models.user import User


class AgentService:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def get_catalog() -> list[dict[str, str]]:
        return [
            {
                "name": "knowledge_agent",
                "display_name": "Knowledge Agent",
                "description": "Answers questions grounded in indexed company documents.",
                "status": "active",
            },
            {
                "name": "support_agent",
                "display_name": "Customer Support Agent",
                "description": "Classifies issues and drafts support-oriented responses.",
                "status": "active",
            },
            {
                "name": "workflow_agent",
                "display_name": "Workflow Agent",
                "description": "Coordinates workflow and approval recommendations.",
                "status": "active",
            },
            {
                "name": "analytics_agent",
                "display_name": "Analytics Agent",
                "description": "Summarizes KPI and trend-oriented insights.",
                "status": "active",
            },
        ]

    def execute(self, user: User, message: str) -> AgentRun:
        orchestrator = AgentOrchestrator(self.db)
        result = orchestrator.run(message=message, organization_id=user.organization_id)
        run = AgentRun(
            organization_id=user.organization_id,
            requested_by_user_id=user.id,
            message=message,
            selected_agent=result.get("selected_agent", "knowledge_agent"),
            response=result.get("final_response", "No response generated."),
            status="completed",
        )
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    def list_runs(self, user: User) -> list[AgentRun]:
        return list(
            self.db.scalars(
                select(AgentRun)
                .where(AgentRun.organization_id == user.organization_id)
                .order_by(desc(AgentRun.created_at), desc(AgentRun.id))
                .limit(200)
            )
        )
