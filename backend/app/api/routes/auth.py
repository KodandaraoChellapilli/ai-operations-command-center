from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user, require_role, to_user_response
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    CreateOrganizationUserRequest,
    LoginRequest,
    RegisterRequest,
    RoleType,
    UpdateOrganizationUserRequest,
    UserResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    auth_service = AuthService(db)
    try:
        return auth_service.register(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    auth_service = AuthService(db)
    try:
        return auth_service.login(payload)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc))


@router.post("/logout")
def logout(user: User = Depends(get_current_user)) -> dict[str, str]:
    _ = user
    return {"message": "Logout successful. Remove token on the client."}


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserResponse:
    return to_user_response(db, user)


@router.get("/admin-only")
def admin_only(
    user: User = Depends(require_role({RoleType.ADMIN})),
    db: Session = Depends(get_db),
) -> dict[str, UserResponse]:
    return {"user": to_user_response(db, user)}


@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_org_user(
    payload: CreateOrganizationUserRequest,
    admin_user: User = Depends(require_role({RoleType.ADMIN})),
    db: Session = Depends(get_db),
) -> UserResponse:
    auth_service = AuthService(db)
    try:
        return auth_service.create_organization_user(admin_user=admin_user, payload=payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.get("/users", response_model=list[UserResponse])
def list_org_users(
    user: User = Depends(require_role({RoleType.ADMIN, RoleType.MANAGER})),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    auth_service = AuthService(db)
    return auth_service.list_organization_users(user)


@router.patch("/users/{user_id}", response_model=UserResponse)
def update_org_user(
    user_id: int,
    payload: UpdateOrganizationUserRequest,
    admin_user: User = Depends(require_role({RoleType.ADMIN})),
    db: Session = Depends(get_db),
) -> UserResponse:
    auth_service = AuthService(db)
    try:
        return auth_service.update_organization_user(
            requesting_user=admin_user,
            user_id=user_id,
            name=payload.name,
            role=payload.role.value if payload.role else None,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.delete("/users/{user_id}")
def delete_org_user(
    user_id: int,
    admin_user: User = Depends(require_role({RoleType.ADMIN})),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    auth_service = AuthService(db)
    try:
        auth_service.delete_organization_user(requesting_user=admin_user, user_id=user_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return {"message": "User deleted successfully."}
