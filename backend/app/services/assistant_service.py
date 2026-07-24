import json
from collections.abc import AsyncGenerator

import httpx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.conversation import Conversation
from app.models.user import User
from app.schemas.retrieval import RetrievalResult
from app.services.rag_service import RagService


class AssistantService:
    def __init__(self, db: Session):
        self.db = db
        self.rag_service = RagService(db)

    def get_history(self, user: User, limit: int = 50) -> list[Conversation]:
        query = (
            select(Conversation)
            .where(Conversation.user_id == user.id)
            .order_by(desc(Conversation.created_at), desc(Conversation.id))
            .limit(limit)
        )
        return list(self.db.scalars(query))

    async def stream_answer(self, user: User, question: str) -> AsyncGenerator[str, None]:
        retrieval_results = self.rag_service.similarity_search(company_id=user.organization_id, query=question, top_k=5)
        context = self._build_context(retrieval_results)

        final_answer = ""
        async for chunk in self._stream_llm_response(question=question, context=context):
            final_answer += chunk
            yield self._sse_payload("token", chunk)

        conversation = Conversation(user_id=user.id, question=question, answer=final_answer.strip())
        self.db.add(conversation)
        self.db.commit()
        self.db.refresh(conversation)

        yield self._sse_payload(
            "done",
            json.dumps({"conversation_id": conversation.id, "created_at": conversation.created_at.isoformat()}),
        )

    async def _stream_llm_response(self, question: str, context: str) -> AsyncGenerator[str, None]:
        if not settings.openai_api_key:
            fallback = self._fallback_answer(question=question, context=context)
            for token in fallback.split(" "):
                yield token + " "
            return

        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {settings.openai_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": settings.openai_model,
            "stream": True,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are an AI operations assistant. Answer only from provided company context. "
                        "If context is insufficient, say what is missing."
                    ),
                },
                {"role": "system", "content": f"Company context:\n{context}"},
                {"role": "user", "content": question},
            ],
            "temperature": 0.2,
        }

        async with httpx.AsyncClient(timeout=90.0) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line or not line.startswith("data: "):
                        continue
                    data = line.removeprefix("data: ").strip()
                    if data == "[DONE]":
                        break
                    parsed = json.loads(data)
                    delta = parsed["choices"][0]["delta"].get("content")
                    if delta:
                        yield delta

    @staticmethod
    def _build_context(results: list[RetrievalResult]) -> str:
        if not results:
            return "No indexed company documents were found for this query."

        context_parts = []
        for item in results:
            context_parts.append(
                f"[{item.document_filename} chunk {item.chunk_index}, score {item.score:.3f}] {item.chunk_text}"
            )
        return "\n".join(context_parts)

    @staticmethod
    def _fallback_answer(question: str, context: str) -> str:
        return (
            "This response is generated from the internal retrieval context without an external LLM key. "
            f"Question: {question}\n\nRelevant context:\n{context}"
        )

    @staticmethod
    def _sse_payload(event: str, data: str) -> str:
        return f"event: {event}\ndata: {data}\n\n"
