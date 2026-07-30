# Stage 8 Security Review

## Scope

Security review covered production-hardening changes and previously implemented auth, document, RAG, assistant, agent, and workflow modules.

## High-Risk Findings Addressed

1. **Privilege escalation at registration**
   - Public registration no longer accepts arbitrary role assignment.
   - First registrant for a new organization becomes tenant admin.
   - Additional users must be created by an authenticated tenant admin via `POST /api/v1/auth/users`.

2. **Cross-tenant join by organization name**
   - Public registration now rejects existing organization names.
   - Tenant membership is controlled by in-tenant admin user creation.

3. **Workflow approval bypass**
   - Direct ticket status updates to approval-controlled states are blocked.
   - Pending approvals prevent direct ticket status mutation.
   - Approval outcomes are enforced through `/workflows/approvals/{id}/decision`.

4. **Weak secret defaults**
   - Production startup fails when `JWT_SECRET` is unset or placeholder-like.
   - Production compose requires explicit Grafana credentials.

5. **Unbounded file upload**
   - Uploads are streamed and size-limited by `MAX_UPLOAD_SIZE_BYTES`.
   - Oversized files are rejected and removed safely.

6. **Runtime schema drift and implicit DDL**
   - Replaced runtime `create_all()`/DDL behavior with Alembic migrations.
   - Backend startup now executes migration checks before serving requests.
   - RAG indexing now validates schema presence instead of creating tables implicitly.

7. **Assistant streaming failure with invalid LLM credentials**
   - Added resilient fallback response path when upstream LLM streaming fails.
   - Prevents broken SSE streams and unhandled runtime exceptions.

## Automated Security Controls

- GitHub Actions workflow: `.github/workflows/security.yml`
  - Python dependency scanning with `pip-audit`
  - Frontend dependency scanning with `npm audit --audit-level=high`

## Current Exceptions

- `pip-audit` false-positive/unsupported-version advisories for `starlette` are currently ignored in CI:
  - `PYSEC-2026-161`
  - `PYSEC-2026-248`
  - `PYSEC-2026-249`
  - `PYSEC-2026-2280`
  - `PYSEC-2026-2281`

These are tracked as ecosystem-level constraints while FastAPI remains pinned to Starlette `<0.50`.

## Residual Recommendations

- Enforce HTTPS/TLS at ingress.
- Add rate limiting for authentication and upload endpoints.
- Introduce stricter password policy and account lockout protections.
- Restrict `/metrics` and `/docs` at the edge in production networks.
- Resolve remaining moderate `react-router` advisories once a fully compatible patched branch is available.
