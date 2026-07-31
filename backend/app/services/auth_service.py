from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.organization import Organization
from app.models.user import User
from app.schemas.auth import CreateOrganizationUserRequest, AuthTokenResponse, LoginRequest, RegisterRequest, UserResponse


class AuthService:
    def __init__(self, db: Session):
        self.db = db

    def register(self, payload: RegisterRequest) -> AuthTokenResponse:
        existing_user = self.db.scalar(select(User).where(User.email == payload.email))
        if existing_user:
            raise ValueError("A user with this email already exists.")

        organization = self.db.scalar(select(Organization).where(Organization.name == payload.organization_name))
        if organization:
            raise ValueError("Organization name is already registered. Ask an admin to invite you.")

        organization = Organization(name=payload.organization_name)
        self.db.add(organization)
        self.db.flush()

        user = User(
            name=payload.name,
            email=payload.email,
            password=hash_password(payload.password),
            role="Admin",
            organization_id=organization.id,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        self.db.refresh(organization)

        token = create_access_token(str(user.id))
        return AuthTokenResponse(access_token=token, user=self._to_user_response(user, organization))

    def create_organization_user(self, admin_user: User, payload: CreateOrganizationUserRequest) -> UserResponse:
        existing_user = self.db.scalar(select(User).where(User.email == payload.email))
        if existing_user:
            raise ValueError("A user with this email already exists.")

        organization = self.db.get(Organization, admin_user.organization_id)
        if organization is None:
            raise LookupError("Organization not found.")

        user = User(
            name=payload.name,
            email=payload.email,
            password=hash_password(payload.password),
            role=payload.role.value,
            organization_id=admin_user.organization_id,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return self._to_user_response(user, organization)

    def login(self, payload: LoginRequest) -> AuthTokenResponse:
        user = self.db.scalar(select(User).where(User.email == payload.email))
        if not user or not verify_password(payload.password, user.password):
            raise PermissionError("Invalid email or password.")

        organization = self.db.get(Organization, user.organization_id)
        token = create_access_token(str(user.id))
        return AuthTokenResponse(access_token=token, user=self._to_user_response(user, organization))

    def list_organization_users(self, requesting_user: User) -> list[UserResponse]:
        organization = self.db.get(Organization, requesting_user.organization_id)
        users = list(
            self.db.scalars(
                select(User)
                .where(User.organization_id == requesting_user.organization_id)
                .order_by(User.created_at.desc(), User.id.desc())
            )
        )
        return [self._to_user_response(user, organization) for user in users]

    def update_organization_user(
        self,
        requesting_user: User,
        user_id: int,
        name: str | None = None,
        role: str | None = None,
    ) -> UserResponse:
        user = self.db.get(User, user_id)
        if user is None or user.organization_id != requesting_user.organization_id:
            raise LookupError("User not found.")
        if name:
            user.name = name
        if role:
            user.role = role
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        organization = self.db.get(Organization, requesting_user.organization_id)
        return self._to_user_response(user, organization)

    def delete_organization_user(self, requesting_user: User, user_id: int) -> None:
        user = self.db.get(User, user_id)
        if user is None or user.organization_id != requesting_user.organization_id:
            raise LookupError("User not found.")
        if user.id == requesting_user.id:
            raise ValueError("You cannot delete your own account.")
        self.db.delete(user)
        self.db.commit()

    @staticmethod
    def _to_user_response(user: User, organization: Organization) -> UserResponse:
        return UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            organization_id=user.organization_id,
            organization_name=organization.name,
        )
