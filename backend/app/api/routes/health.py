import httpx
from fastapi import APIRouter, HTTPException, status
from sqlalchemy import text

from app.core.config import settings
from app.database.session import engine

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/liveness")
def liveness_check() -> dict[str, str]:
    return {"status": "alive"}


@router.get("/health/readiness")
def readiness_check() -> dict[str, str]:
    db_ok = False
    vector_ok = False

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    try:
        with httpx.Client(timeout=2.0) as client:
            response = client.get(f"{settings.vector_database_url}/collections")
            vector_ok = response.status_code < 500
    except Exception:
        vector_ok = False

    if not db_ok or not vector_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"database": db_ok, "vector_database": vector_ok},
        )

    return {"status": "ready", "database": "ok", "vector_database": "ok"}
