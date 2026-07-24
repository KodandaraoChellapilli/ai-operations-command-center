from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.assistant import ChatRequest, ConversationResponse
from app.services.assistant_service import AssistantService

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.get("/history", response_model=list[ConversationResponse])
def conversation_history(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ConversationResponse]:
    assistant_service = AssistantService(db)
    conversations = assistant_service.get_history(user=user)
    return [
        ConversationResponse(
            id=conversation.id,
            question=conversation.question,
            answer=conversation.answer,
            created_at=conversation.created_at,
        )
        for conversation in conversations
    ]


@router.post("/chat/stream")
async def chat_stream(
    payload: ChatRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    assistant_service = AssistantService(db)
    stream = assistant_service.stream_answer(user=user, question=payload.question)
    return StreamingResponse(stream, media_type="text/event-stream")
