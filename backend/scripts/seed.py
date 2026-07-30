import sys
from pathlib import Path

from sqlalchemy import select

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.database.session import SessionLocal
from app.models.user import User
from app.schemas.auth import CreateOrganizationUserRequest, RegisterRequest
from app.services.auth_service import AuthService
from app.services.workflow_engine import WorkflowEngine


def seed() -> None:
    db = SessionLocal()
    try:
        auth_service = AuthService(db)
        workflow_engine = WorkflowEngine(db)

        organization_name = "Demo Organization"
        admin_email = "admin@demo.example"
        admin_password = "ChangeMe123!"

        existing_admin = db.scalar(select(User).where(User.email == admin_email))
        if existing_admin is None:
            token_response = auth_service.register(
                RegisterRequest(
                    name="Demo Admin",
                    email=admin_email,
                    password=admin_password,
                    organization_name=organization_name,
                )
            )
            admin_user = db.get(User, token_response.user.id)
        else:
            admin_user = existing_admin

        assert admin_user is not None

        manager_email = "manager@demo.example"
        manager = db.scalar(select(User).where(User.email == manager_email))
        if manager is None:
            manager = auth_service.create_organization_user(
                admin_user=admin_user,
                payload=CreateOrganizationUserRequest(
                    name="Demo Manager",
                    email=manager_email,
                    password="ChangeMe123!",
                    role="Manager",
                ),
            )

        employee_email = "employee@demo.example"
        employee = db.scalar(select(User).where(User.email == employee_email))
        if employee is None:
            employee = auth_service.create_organization_user(
                admin_user=admin_user,
                payload=CreateOrganizationUserRequest(
                    name="Demo Employee",
                    email=employee_email,
                    password="ChangeMe123!",
                    role="Employee",
                ),
            )

        workflow_engine.get_registered_workflows(admin_user.organization_id)
        db.commit()
        print("Seed completed successfully.")
        print(f"Admin login: {admin_email} / {admin_password}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
