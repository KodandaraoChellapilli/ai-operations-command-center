# ai-operations-command-center
AI SaaS platform for business automation using AI agents, RAG, document intelligence, and workflow automation.

## Architecture Docs

- `docs/agents-architecture.md`: Stage 6 LangGraph multi-agent architecture and responsibilities.
- `docs/workflow-automation-architecture.md`: Stage 7 workflow engine, approvals, notifications, and audit design.
- `docs/production-deployment-guide.md`: Stage 8 production deployment and operations runbook.
- `docs/api-documentation.md`: API documentation strategy and endpoint catalog.
- `docs/security-review.md`: Stage 8 security review findings and mitigations.

## API Documentation

- Swagger UI: `GET /docs`
- ReDoc: `GET /redoc`
- OpenAPI JSON: `GET /openapi.json`

## Monitoring and Health

- Liveness: `GET /api/v1/health/liveness`
- Readiness: `GET /api/v1/health/readiness`
- Metrics (Prometheus): `GET /metrics`

## Production Infrastructure

- Dev stack: `docker-compose.yml`
- Production stack: `docker-compose.prod.yml`
- CI pipeline: `.github/workflows/ci.yml`
- CD pipeline: `.github/workflows/cd.yml`
- Security scanning: `.github/workflows/security.yml`

## Database Migrations

- Alembic config: `backend/alembic.ini`
- Migration scripts: `backend/alembic/versions`
- Apply migrations:
  - Local: `cd backend && alembic upgrade head`
  - Docker: `docker compose exec backend alembic upgrade head`
- Roll back one revision: `cd backend && alembic downgrade -1`

## Seed Data

- Seed script: `backend/scripts/seed.py`
- Run locally: `cd backend && python scripts/seed.py`
- Run in Docker: `docker compose exec backend python scripts/seed.py`
