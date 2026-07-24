from datetime import datetime

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=4000)


class ConversationResponse(BaseModel):
    id: int
    question: str
    answer: str
    created_at: datetime
