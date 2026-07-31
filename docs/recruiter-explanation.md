# Recruiter Explanation - CoreBuild AI

## What CoreBuild AI Does

CoreBuild AI is an enterprise SaaS application that helps operations teams run smarter internal processes with AI.  
It combines document intelligence, a context-aware assistant, and workflow automation in one platform.

In plain terms: teams upload company documents, the system indexes them, and employees can ask questions or trigger workflows that are grounded in real company knowledge.

## Business Problem

Companies struggle with:

- knowledge scattered across documents and tools
- inconsistent answers to recurring internal questions
- manual, slow approvals and process execution

CoreBuild AI addresses this by creating a single operational layer where:

- company knowledge is searchable and structured
- AI responses are grounded via retrieval, not generic guesses
- workflows and approvals run with visibility and history

## Architecture Overview

CoreBuild AI uses a modern full-stack, service-oriented architecture:

- Frontend: React + TypeScript + Vite SaaS UI
- Backend: FastAPI with clean route/service separation
- Database: PostgreSQL for transactional data
- Vector layer: Qdrant and pgvector-compatible retrieval workflow
- AI orchestration: LangGraph for specialized agents
- Deployment: Docker Compose with health checks and startup ordering

### Core runtime flow

1. User action in frontend (upload, ask assistant, run workflow)
2. Authenticated API request to backend
3. Backend services execute business logic
4. Data persistence in PostgreSQL and retrieval context from vector store
5. AI provider call (OpenAI-compatible endpoint)
6. Streaming or structured response returned to UI

## AI / RAG Workflow

1. User uploads `PDF`, `DOCX`, or `TXT` files.
2. Backend extracts text and chunks it.
3. Chunks are embedded and indexed for similarity search.
4. On assistant question:
   - query embedding + vector retrieval runs
   - relevant context is merged into the prompt
   - LLM response is generated and streamed back
5. Conversation history is persisted for continuity and auditability.

## Technical Challenges Solved

- Built multi-tenant auth with role-based authorization.
- Stabilized Dockerized startup, health checks, and migration boot sequence.
- Implemented Alembic migrations replacing ad-hoc table creation.
- Fixed CORS and request-path issues causing front/back communication failures.
- Hardened workflow deletion semantics around historical run integrity.
- Improved assistant reliability with deterministic intent routing and clearer fallback behavior.
- Completed end-to-end production audit scripts validating feature claims and persistence across restarts.

## Engineering Contributions Demonstrated

This project demonstrates senior-level, end-to-end product engineering across:

- **Full-stack delivery:** frontend UX + backend APIs + DB modeling + migrations
- **AI engineering:** RAG, retrieval validation, agent orchestration, streaming responses
- **DevOps:** Docker workflows, CI readiness, health checks, operational validation
- **Quality:** automated tests, audit scripts, runtime verification, defect triage
- **Product ownership:** turning a developer prototype into a polished, portfolio-grade SaaS experience

## Why This Matters for Hiring

CoreBuild AI shows practical ability to:

- design systems beyond demos
- ship production-capable AI applications
- balance architecture quality with speed of delivery
- translate complex AI infrastructure into customer-facing business value
