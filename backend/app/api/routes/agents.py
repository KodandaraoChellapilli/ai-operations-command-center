from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.agents import AgentCatalogItem, AgentOrchestrateRequest, AgentOrchestrateResponse, AgentRunResponse
from app.services.agent_service import AgentService

router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("", response_model=list[AgentCatalogItem])
def list_agents() -> list[AgentCatalogItem]:
    return [AgentCatalogItem(**item) for item in AgentService.get_catalog()]


@router.get("/runs", response_model=list[AgentRunResponse])
def list_agent_runs(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AgentRunResponse]:
    service = AgentService(db)
    runs = service.list_runs(user)
    return [AgentRunResponse.model_validate(run, from_attributes=True) for run in runs]


@router.post("/execute", response_model=AgentOrchestrateResponse)
def execute_agent(
    payload: AgentOrchestrateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentOrchestrateResponse:
    service = AgentService(db)
    run = service.execute(user=user, message=payload.message)
    return AgentOrchestrateResponse(
        selected_agent=run.selected_agent,
        response=run.response,
    )


@router.post("/orchestrate", response_model=AgentOrchestrateResponse)
def orchestrate_agents(
    payload: AgentOrchestrateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentOrchestrateResponse:
    return execute_agent(payload=payload, user=user, db=db)
