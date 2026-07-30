from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.core.config import settings


def _get_jwt_signing_secret() -> str:
    secret = settings.jwt_secret
    if not secret:
        return "development-jwt-secret-please-change-32-bytes"
    if len(secret) < 32 and settings.environment.lower() != "production":
        # Avoid weak-key JWT warnings in development while preserving configured secrets in production.
        return (secret + ("_" * 32))[:32]
    return secret


def hash_password(password: str) -> str:
    password_bytes = password.encode("utf-8")
    hashed_password = bcrypt.hashpw(password_bytes, bcrypt.gensalt())
    return hashed_password.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def create_access_token(subject: str, expires_minutes: int | None = None) -> str:
    if expires_minutes is None:
        expires_minutes = settings.jwt_expiration_minutes
    now = datetime.now(UTC)
    payload = {"sub": subject, "iat": now, "exp": now + timedelta(minutes=expires_minutes)}
    return jwt.encode(payload, _get_jwt_signing_secret(), algorithm="HS256")


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, _get_jwt_signing_secret(), algorithms=["HS256"])
