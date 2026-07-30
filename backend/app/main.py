import logging
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse

from app.api.router import api_router
from app.core.config import settings
from app.core.logging import configure_logging
from app.core.metrics import MetricsRegistry
from app.models import approval, audit_log, conversation, document, notification, organization, ticket, user, workflow, workflow_run  # noqa: F401

configure_logging()
logger = logging.getLogger(__name__)
metrics_registry = MetricsRegistry()


@asynccontextmanager
async def lifespan(app: FastAPI):
    _ = app
    Path(settings.documents_storage_path).mkdir(parents=True, exist_ok=True)
    if settings.environment.lower() == "production" and (
        not settings.jwt_secret or settings.jwt_secret.lower() in {"change-me", "default", "secret"}
    ):
        raise RuntimeError("JWT_SECRET must be set to a strong value in production.")
    logger.info("application_started environment=%s version=%s", settings.environment, settings.app_version)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Production-ready API for AI Operations Command Center.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    openapi_tags=[
        {"name": "health", "description": "Liveness, readiness, and service health APIs."},
        {"name": "auth", "description": "Authentication and authorization flows."},
        {"name": "documents", "description": "Document management and indexing operations."},
        {"name": "retrieval", "description": "RAG retrieval and similarity search operations."},
        {"name": "assistant", "description": "Streaming AI assistant and history endpoints."},
        {"name": "agents", "description": "LangGraph-based specialized agent orchestration."},
        {"name": "workflows", "description": "Workflow automation, approvals, notifications, and audit trails."},
    ],
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(api_router, prefix="/api/v1")


@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    request_id = request.headers.get("x-request-id", str(uuid4()))
    started_at = metrics_registry.start_timer()
    response = await call_next(request)
    response.headers["x-request-id"] = request_id
    response.headers["x-content-type-options"] = "nosniff"
    response.headers["x-frame-options"] = "DENY"
    response.headers["referrer-policy"] = "strict-origin-when-cross-origin"
    response.headers["permissions-policy"] = "geolocation=(), camera=(), microphone=()"
    metrics_registry.record(request.method, request.url.path, response.status_code, started_at)
    logger.info(
        "request_completed request_id=%s method=%s path=%s status=%s",
        request_id,
        request.method,
        request.url.path,
        response.status_code,
    )
    return response


@app.get("/", tags=["health"])
def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "openapi": "/openapi.json",
        "health": "/api/v1/health/readiness",
    }


@app.get("/metrics", tags=["health"], response_class=PlainTextResponse)
def metrics() -> str:
    return metrics_registry.render_prometheus()


@app.exception_handler(RequestValidationError)
async def request_validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    _ = request
    return JSONResponse(status_code=422, content={"detail": exc.errors(), "message": "Invalid request payload."})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    _ = request
    logger.exception("unhandled_exception error=%s", str(exc))
    return JSONResponse(status_code=500, content={"message": "Internal server error."})
