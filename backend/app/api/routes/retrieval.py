from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.retrieval import RetrievalRequest, RetrievalResponse
from app.services.rag_service import RagService

router = APIRouter(prefix="/retrieval", tags=["retrieval"])


@router.post("/search", response_model=RetrievalResponse)
def retrieval_search(
    payload: RetrievalRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RetrievalResponse:
    rag_service = RagService(db)
    results = rag_service.similarity_search(company_id=user.organization_id, query=payload.query, top_k=payload.top_k)
    return RetrievalResponse(query=payload.query, results=results)
