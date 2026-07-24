# Production Deployment Guide

## 1. Prerequisites

- Docker Engine 24+
- Docker Compose v2
- TLS termination (cloud load balancer or ingress)
- Managed secret store for runtime secrets

## 2. Environment Variables

Create a production `.env` file based on `.env.example`, and set:

- `DATABASE_URL`
- `VECTOR_DATABASE_URL`
- `OPENAI_API_KEY`
- `JWT_SECRET`
- `POSTGRES_PASSWORD`
- `GRAFANA_ADMIN_PASSWORD`

Never commit real secrets.

## 3. Build and Deploy

### Option A: Direct compose deploy

```bash
docker compose --env-file .env -f docker-compose.prod.yml up -d --build
```

### Option B: CI/CD image promotion

Use the GitHub Actions CD workflow (`.github/workflows/cd.yml`) to build and push images to GHCR, then deploy tagged images in your environment.

## 4. Verify Runtime Health

- Backend liveness: `GET /api/v1/health/liveness`
- Backend readiness: `GET /api/v1/health/readiness`
- Metrics: `GET /metrics`
- Swagger docs: `GET /docs`

## 5. Monitoring Stack

`docker-compose.prod.yml` includes:

- Prometheus (`:9090`) scraping backend metrics
- Grafana (`:3000`) for dashboarding

## 6. Logging

- Structured key-value logs are emitted from backend request middleware.
- Every response includes an `x-request-id` header for traceability.
- Ship logs to your centralized logging platform (CloudWatch, Datadog, ELK, etc.).

## 7. Rollback

- Keep versioned image tags (e.g., `v1.0.0`, `v1.0.1`).
- Roll back by redeploying the previous known-good image tag.
- Validate with readiness checks before switching traffic.

## 8. Security Baseline

- Run `.github/workflows/security.yml` regularly.
- Rotate `JWT_SECRET` and API keys on a schedule.
- Restrict network access to postgres/vector services.
- Enforce HTTPS and secure headers at the edge.
