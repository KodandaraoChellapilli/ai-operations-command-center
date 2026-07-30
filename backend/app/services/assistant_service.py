import json
from collections.abc import AsyncGenerator
from enum import Enum

import httpx
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.conversation import Conversation
from app.models.user import User
from app.schemas.retrieval import RetrievalResult
from app.services.rag_service import RagService


class AssistantIntent(str, Enum):
    GREETING = "greeting"
    COMPANY = "company"
    GENERAL = "general"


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
        intent = self._classify_intent(question=question, has_company_context=bool(retrieval_results))

        final_answer = ""
        async for chunk in self._stream_answer_by_intent(
            intent=intent,
            question=question,
            context=context,
            has_company_context=bool(retrieval_results),
        ):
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

    async def _stream_answer_by_intent(
        self,
        intent: AssistantIntent,
        question: str,
        context: str,
        has_company_context: bool,
    ) -> AsyncGenerator[str, None]:
        if intent == AssistantIntent.GREETING:
            async for token in self._yield_text_tokens("Hello! I can help with company-document questions and general guidance."):
                yield token
            return

        if intent == AssistantIntent.COMPANY and not has_company_context:
            no_match = (
                "I could not find matching company documents for that question yet. "
                "Please upload or index the relevant policy documents, then ask again."
            )
            async for token in self._yield_text_tokens(no_match):
                yield token
            return

        api_key = (settings.openai_api_key or "").strip()
        if not api_key:
            fallback = self._fallback_no_key_answer(intent=intent, question=question, context=context)
            async for token in self._yield_text_tokens(fallback):
                yield token
            return

        system_prompt = self._build_system_prompt(intent=intent, has_company_context=has_company_context)
        async for token in self._stream_provider_response(
            api_key=api_key,
            system_prompt=system_prompt,
            question=question,
            context=context,
            intent=intent,
        ):
            yield token

    async def _stream_provider_response(
        self,
        api_key: str,
        system_prompt: str,
        question: str,
        context: str,
        intent: AssistantIntent,
    ) -> AsyncGenerator[str, None]:
        base_url = self._resolve_llm_base_url(api_key=api_key)
        url = f"{base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        if "openrouter.ai" in base_url:
            headers["HTTP-Referer"] = "http://localhost:5173"
            headers["X-Title"] = "AI Operations Command Center"

        payload = {
            "model": settings.openai_model,
            "stream": True,
            "messages": [
                {
                    "role": "system",
                    "content": system_prompt,
                },
                {"role": "system", "content": f"Company context:\n{context}"},
                {"role": "user", "content": question},
            ],
            "temperature": 0.2,
        }

        try:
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
            return
        except httpx.HTTPStatusError:
            fallback = self._fallback_provider_unavailable_answer(intent=intent, question=question, context=context)
            async for token in self._yield_text_tokens(fallback):
                yield token
        except Exception:
            fallback = self._fallback_provider_unavailable_answer(intent=intent, question=question, context=context)
            async for token in self._yield_text_tokens(fallback):
                yield token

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
    def _fallback_no_key_answer(intent: AssistantIntent, question: str, context: str) -> str:
        if intent == AssistantIntent.COMPANY:
            return (
                "I am in retrieval-only mode because no LLM API key is configured. "
                "Based on indexed company documents, here is what I found:\n"
                f"{context}"
            )
        return (
            "I am currently in retrieval-only mode because no LLM API key is configured. "
            "I can still answer from indexed company documents, but general knowledge answers require model access."
        )

    @staticmethod
    def _fallback_provider_unavailable_answer(intent: AssistantIntent, question: str, context: str) -> str:
        if intent == AssistantIntent.COMPANY:
            return (
                "I could not reach the LLM provider right now, so I am using retrieved company context only:\n"
                f"{context}"
            )
        return (
            "I am having trouble reaching the LLM provider right now. "
            "Please try again shortly for general knowledge responses."
        )

    @staticmethod
    def _sse_payload(event: str, data: str) -> str:
        return f"event: {event}\ndata: {data}\n\n"

    @staticmethod
    async def _yield_text_tokens(text: str) -> AsyncGenerator[str, None]:
        for token in text.split(" "):
            yield token + " "

    @staticmethod
    def _classify_intent(question: str, has_company_context: bool) -> AssistantIntent:
        normalized = question.strip().lower()
        greeting_tokens = {
            "hi",
            "hello",
            "hey",
            "good morning",
            "good afternoon",
            "good evening",
            "how are you",
            "how is life treating you",
        }
        if normalized in greeting_tokens:
            return AssistantIntent.GREETING

        company_indicators = {
            "company",
            "our",
            "policy",
            "policies",
            "document",
            "documents",
            "workflow",
            "ticket",
            "support",
            "sop",
            "refund",
            "internal",
            "team",
        }
        if any(indicator in normalized for indicator in company_indicators) or has_company_context:
            return AssistantIntent.COMPANY
        return AssistantIntent.GENERAL

    @staticmethod
    def _build_system_prompt(intent: AssistantIntent, has_company_context: bool) -> str:
        if intent == AssistantIntent.COMPANY and has_company_context:
            return (
                "You are an AI operations assistant. Prioritize the provided company context and answer with concise "
                "business-friendly guidance. If using company context, state that the answer is based on company documents."
            )
        return (
            "You are an AI operations assistant. Answer conversational and general knowledge questions clearly and concisely. "
            "If relevant company context is provided, use it and mention when the answer is based on company documents."
        )

    @staticmethod
    def _resolve_llm_base_url(api_key: str) -> str:
        configured = (settings.openai_base_url or "").strip().rstrip("/")
        configured_normalized = configured
        if configured and not (configured.startswith("http://") or configured.startswith("https://")):
            configured_normalized = f"https://{configured}"
        if api_key.startswith("sk-or-"):
            if not configured_normalized or configured_normalized == "https://api.openai.com/v1":
                return "https://openrouter.ai/api/v1"
        if configured_normalized:
            return configured_normalized
        if api_key.startswith("sk-or-"):
            return "https://openrouter.ai/api/v1"
        return "https://api.openai.com/v1"
