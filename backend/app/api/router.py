from fastapi import APIRouter

from app.api.routes.analytics import router as analytics_router
from app.api.routes.agents import router as agents_router
from app.api.routes.assistant import router as assistant_router
from app.api.routes.auth import router as auth_router
from app.api.routes.billing import router as billing_router
from app.api.routes.documents import router as documents_router
from app.api.routes.health import router as health_router
from app.api.routes.organization import router as organization_router
from app.api.routes.retrieval import router as retrieval_router
from app.api.routes.workflows import router as workflows_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(documents_router)
api_router.include_router(retrieval_router)
api_router.include_router(assistant_router)
api_router.include_router(agents_router)
api_router.include_router(workflows_router)
api_router.include_router(analytics_router)
api_router.include_router(organization_router)
api_router.include_router(billing_router)
