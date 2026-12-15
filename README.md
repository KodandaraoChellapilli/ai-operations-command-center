# CoreBuild AI: AI Operations Command Center

A multi-tenant SaaS prototype that lets operations teams upload company documents, ask grounded questions about them, route requests to specialised agents, and run auditable workflows, all in one workspace.

![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C)
![React](https://img.shields.io/badge/React-TypeScript-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)

## Problem

Operations teams lose time searching scattered documents, answering the same policy questions repeatedly, and tracking manual approvals with little visibility. Answers drift between people, and there is no history of what was decided or why.

## Solution

- **Document intelligence.** Upload PDF, DOCX or TXT files. They are parsed, chunked and indexed per organisation.
- **Grounded assistant.** Questions are answered from retrieved document chunks, streamed to the UI over Server-Sent Events. With no LLM key configured, the assistant falls back to a retrieval-only answer built from the retrieved context.
- **Agent orchestration.** A LangGraph graph routes each request to a knowledge, support, workflow or analytics agent, and stores run history.
- **Workflows.** Define workflows, execute them, and review run history linked to tickets and notifications.
- **Multi-tenant access control.** JWT authentication with organisation scoping and Admin / Manager / Employee roles.

## Architecture

```mermaid
flowchart LR
  U[User] --> FE[React + TypeScript frontend]
  FE -->|JWT, REST, SSE| API[FastAPI backend]
  API --> DB[(PostgreSQL)]
  API --> RAG[RAG service]
  RAG -->|pgvector similarity search| DB
  API --> ORCH[LangGraph orchestrator]
  ORCH --> KA[Knowledge agent]
  ORCH --> SA[Support agent]
  ORCH --> WA[Workflow agent]
  ORCH --> AA[Analytics agent]
  KA --> RAG
  API --> LLM[OpenAI-compatible LLM API]
  API --> WF[Workflow engine]
```

Implementation notes (verified against the code):

- **Retrieval.** `backend/app/services/rag_service.py` stores chunk embeddings in PostgreSQL with pgvector and searches by cosine distance. On databases without pgvector (such as the SQLite used in tests) it falls back to storing vectors as JSON and scoring in Python.
- **Embeddings.** Vectors are produced by a lightweight hashed bag-of-words function, not a learned embedding model. This keeps the project runnable offline with no API key, but retrieval quality is limited compared with a real embedding model.
- **Routing.** The orchestrator selects an agent by keyword matching on the user message (support, workflow, analytics, otherwise knowledge).
- **Qdrant.** A Qdrant container is provisioned in `docker-compose.yml`, but the backend does not currently query it. Retrieval uses pgvector.

## Tech stack

| Area | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router |
| Backend | FastAPI, SQLAlchemy, Alembic, Pydantic, PyJWT, bcrypt |
| AI | LangGraph, OpenAI-compatible chat API (optional), pypdf, python-docx |
| Data | PostgreSQL with pgvector |
| Delivery | Docker Compose, Prometheus and Grafana (production compose file), GitHub Actions (CI, CD, security audit) |

## Repository layout

```text
frontend/               React app (pages, components, services)
backend/app/
  api/routes/           auth, documents, retrieval, assistant, agents, workflows, analytics, billing, organization, health
  agents/               LangGraph orchestrator and four agents
  services/             RAG, assistant, workflow engine, analytics, auth
  models/               SQLAlchemy models
backend/alembic/        database migrations
backend/tests/          pytest suite
database/init/          SQL bootstrap
docs/                   architecture, API, security and deployment notes
infra/prometheus/       Prometheus configuration
docker-compose.yml      local stack
docker-compose.prod.yml production-style stack with monitoring
```

## Getting started

### Docker (recommended)

```bash
cp .env.example .env     # then set JWT_SECRET, database passwords and optionally OPENAI_API_KEY
docker compose up --build -d
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API docs (Swagger) | http://localhost:8000/docs |
| Liveness / readiness | `/api/v1/health/liveness`, `/api/v1/health/readiness` on port 8000 |

### Local development

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
python scripts/seed.py            # optional demo data
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

The LLM key is optional. Without `OPENAI_API_KEY`, the assistant returns retrieval-only answers.

### Try it

1. Register an organisation admin account.
2. Upload a PDF, DOCX or TXT document and wait for it to be indexed.
3. Ask the assistant a question about its contents.
4. Create and execute a workflow, then review its run history.

## Testing

```bash
cd backend && pytest
```

The backend suite covers authentication, documents, retrieval, assistant, agents, workflows and product features. GitHub Actions run backend tests, frontend checks and a dependency security audit on pull requests.

## Documentation

- [Agents architecture](docs/agents-architecture.md)
- [Workflow automation](docs/workflow-automation-architecture.md)
- [API reference](docs/api-documentation.md)
- [Security review](docs/security-review.md)
- [Production deployment guide](docs/production-deployment-guide.md)
- [Project summary for non-engineers](docs/recruiter-explanation.md)

## Limitations and roadmap

- Retrieval uses hashed bag-of-words vectors. Next step: a real embedding model, and either wiring up Qdrant or removing it from Compose.
- Agent routing is keyword-based. Next step: LLM or classifier-based intent routing, and evaluation of routing and answer quality.
- No quantitative evaluation of retrieval or answer quality is included yet, so no accuracy figures are claimed.
- Billing is a summary view only. There is no external payment integration.
- No screenshots are included yet.
