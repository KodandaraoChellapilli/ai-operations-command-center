# API Documentation

## Interactive Documentation

The backend exposes OpenAPI-first docs:

- Swagger UI: `/docs`
- ReDoc: `/redoc`
- OpenAPI schema: `/openapi.json`

## Major API Groups

- `health`: liveness/readiness and service health
- `auth`: register/login/logout/session endpoints
- `documents`: upload/list/download/delete document management
- `retrieval`: similarity search over indexed document chunks
- `assistant`: streaming AI assistant + conversation history
- `agents`: LangGraph specialized agent orchestration
- `workflows`: workflow automation engine APIs (tickets, approvals, notifications, audit logs)

## Production Guidance

- Keep `/openapi.json` publicly readable only if required; otherwise protect at gateway level.
- Use generated OpenAPI schema for client SDK generation and contract testing.
- Include API docs verification in CI by ensuring application startup and OpenAPI generation.
