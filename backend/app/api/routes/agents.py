from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.agents.orchestrator import AgentOrchestrator
from app.api.deps.auth import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.agents import AgentOrchestrateRequest, AgentOrchestrateResponse

router = APIRouter(prefix="/agents", tags=["agents"])


@router.post("/orchestrate", response_model=AgentOrchestrateResponse)
def orchestrate_agents(
    payload: AgentOrchestrateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentOrchestrateResponse:
    orchestrator = AgentOrchestrator(db)
    result = orchestrator.run(message=payload.message, organization_id=user.organization_id)
    return AgentOrchestrateResponse(
        selected_agent=result.get("selected_agent", "knowledge_agent"),
        response=result.get("final_response", "No response generated."),
        knowledge_summary=result.get("knowledge_summary"),
        support_summary=result.get("support_summary"),
        workflow_summary=result.get("workflow_summary"),
        analytics_summary=result.get("analytics_summary"),
    )
