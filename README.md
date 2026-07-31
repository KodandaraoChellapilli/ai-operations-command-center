# CoreBuild AI - AI Operations Command Center

CoreBuild AI is a production-style SaaS platform that helps businesses centralize internal knowledge, run AI-assisted operations, and automate repeatable workflows in one secure workspace.

## Project Overview

Operations teams often lose time searching scattered docs, handling repeated policy questions, and managing workflow approvals manually.  
CoreBuild AI solves this by combining:

- Document ingestion and indexing (`PDF`, `DOCX`, `TXT`)
- Retrieval-Augmented Generation (RAG) for grounded answers
- Multi-agent orchestration for specialized tasks
- Workflow execution with audit-friendly history
- Multi-tenant authentication and role-based access

## Business Problem Solved

Most companies have:

- knowledge spread across shared drives and chat threads
- inconsistent answers to policy/process questions
- manual approvals and ticket handling with low visibility

CoreBuild AI turns that into:

- a searchable internal knowledge system
- a reliable assistant that answers from company context
- workflow automation with notifications and run history
- measurable analytics for adoption and operations output

## Architecture (Diagram Description)

High-level request flow:

1. User interacts with React frontend.
2. Frontend calls FastAPI backend with JWT auth.
3. Backend persists operational data in PostgreSQL.
4. Document chunks/embeddings are indexed for retrieval (Qdrant + pgvector support).
5. Assistant and agents retrieve context, call LLM provider, and stream responses.
6. Workflow engine executes ticket-linked automations and logs outcomes.

Runtime services:

- `frontend` (Vite + React + TypeScript)
- `backend` (FastAPI + services + routes)
- `postgres` (transactional system of record)
- `vector-db` (Qdrant for vector retrieval)

## Core Features

- Authentication and organization-aware access (`Admin`, `Manager`, `Employee`)
- Document upload, status tracking, download, deletion
- RAG retrieval endpoints and assistant chat streaming (SSE)
- Specialized AI agents with execution history
- Workflow definitions, execution runs, ticket integration
- Notifications, analytics, billing summary, organization settings, user management
- Dockerized local/prod deployment and health checks

## Technology Stack

- Frontend: `React`, `TypeScript`, `Vite`, `Tailwind CSS`, `React Router`
- Backend: `FastAPI`, `SQLAlchemy`, `Pydantic`, `Alembic`, `PyJWT`, `bcrypt`
- Data: `PostgreSQL`, `pgvector`, `Qdrant`
- AI: `OpenAI-compatible API`, `LangGraph`
- DevOps: `Docker Compose`, `GitHub Actions`

## Repository Structure

```text
frontend/                 # React SaaS UI
backend/                  # FastAPI app, services, models, schemas
backend/alembic/          # DB migration system
database/init/            # SQL bootstrap assets
docs/                     # architecture, security, deployment docs
scripts/                  # audit/verification scripts
docker-compose.yml        # local multi-service runtime
docker-compose.prod.yml   # production-oriented compose runtime
```

## Setup Instructions

### Option A: Docker (recommended)

1. Copy environment variables:
   - `cp .env.example .env` (then set real values)
2. Start services:
   - `docker compose up --build -d`
3. Verify health:
   - `docker compose ps`
   - `http://localhost:8000/api/v1/health/liveness`

### Option B: Local development

Frontend:

- `cd frontend`
- `npm install`
- `npm run dev`

Backend:

- `cd backend`
- `python -m venv .venv`
- `.venv\Scripts\activate` (Windows PowerShell)
- `pip install -r requirements.txt`
- `alembic upgrade head`
- `uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`

## API, Migrations, and Seed

- Swagger UI: [http://localhost:8000/docs](http://localhost:8000/docs)
- ReDoc: [http://localhost:8000/redoc](http://localhost:8000/redoc)
- Liveness: [http://localhost:8000/api/v1/health/liveness](http://localhost:8000/api/v1/health/liveness)
- Readiness: [http://localhost:8000/api/v1/health/readiness](http://localhost:8000/api/v1/health/readiness)

Migrations:

- Local: `cd backend && alembic upgrade head`
- Docker: `docker compose exec backend alembic upgrade head`
- Rollback one revision: `cd backend && alembic downgrade -1`

Seed:

- Local: `cd backend && python scripts/seed.py`
- Docker: `docker compose exec backend python scripts/seed.py`

## Screenshots

Add screenshots in this section before public portfolio publishing:

- Landing page (marketing site)
- Auth flow (register/login)
- Dashboard (KPIs and activity)
- AI Assistant (chat + history)
- Documents and Knowledge Base
- Workflows, Agents, Analytics

Suggested path convention:

- `docs/screenshots/landing.png`
- `docs/screenshots/dashboard.png`
- `docs/screenshots/assistant.png`

## Demo Instructions (Portfolio)

1. Start stack with Docker.
2. Register an organization admin account.
3. Upload sample docs (`PDF`, `DOCX`, `TXT`).
4. Ask assistant a policy/process question.
5. Create + execute a workflow and show run history.
6. Show analytics, notifications, and role-based access behavior.

## Documentation

- `docs/agents-architecture.md`
- `docs/workflow-automation-architecture.md`
- `docs/production-deployment-guide.md`
- `docs/api-documentation.md`
- `docs/security-review.md`
- `docs/recruiter-explanation.md`

## Future Roadmap

- Production-grade external billing integration
- Expanded analytics granularity and export
- Deeper agent observability and trace replay
- Enterprise SSO and policy controls
- Cloud reference deployment templates
