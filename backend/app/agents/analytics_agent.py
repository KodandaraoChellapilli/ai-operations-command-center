from sqlalchemy import text
from sqlalchemy.orm import Session

from app.schemas.document import DocumentStatus

from .state import AgentState


class AnalyticsAgent:
    def __init__(self, db: Session):
        self.db = db

    def run(self, state: AgentState) -> AgentState:
        organization_id = state["organization_id"]

        docs_total = self.db.execute(
            text("SELECT COUNT(*) FROM documents WHERE company_id = :company_id"),
            {"company_id": organization_id},
        ).scalar_one()
        docs_indexed = self.db.execute(
            text("SELECT COUNT(*) FROM documents WHERE company_id = :company_id AND status = :status"),
            {"company_id": organization_id, "status": DocumentStatus.INDEXED.value},
        ).scalar_one()
        conversations_total = self.db.execute(
            text(
                """
                SELECT COUNT(*)
                FROM conversations c
                JOIN users u ON c.user_id = u.id
                WHERE u.organization_id = :organization_id
                """
            ),
            {"organization_id": organization_id},
        ).scalar_one()

        summary = (
            f"Documents: {docs_total}, Indexed: {docs_indexed}, "
            f"Conversations: {conversations_total}"
        )
        response = (
            "Analytics Agent report:\n"
            f"- Total documents: {docs_total}\n"
            f"- Indexed documents: {docs_indexed}\n"
            f"- Assistant conversations: {conversations_total}\n"
        )
        return {"analytics_summary": summary, "final_response": response}
