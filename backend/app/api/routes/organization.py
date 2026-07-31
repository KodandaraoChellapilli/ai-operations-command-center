from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user, require_role
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import RoleType
from app.schemas.organization import OrganizationSettingsResponse, UpdateOrganizationSettingsRequest
from app.services.organization_service import OrganizationService

router = APIRouter(prefix="/organization", tags=["organization"])


@router.get("/settings", response_model=OrganizationSettingsResponse)
def get_settings(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> OrganizationSettingsResponse:
    service = OrganizationService(db)
    organization = service.get_organization(user.organization_id)
    return OrganizationSettingsResponse.model_validate(organization, from_attributes=True)


@router.put("/settings", response_model=OrganizationSettingsResponse)
def update_settings(
    payload: UpdateOrganizationSettingsRequest,
    user: User = Depends(require_role({RoleType.ADMIN, RoleType.MANAGER})),
    db: Session = Depends(get_db),
) -> OrganizationSettingsResponse:
    service = OrganizationService(db)
    try:
        organization = service.update_organization(
            organization_id=user.organization_id,
            name=payload.name,
            description=payload.description,
            logo_url=payload.logo_url,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return OrganizationSettingsResponse.model_validate(organization, from_attributes=True)
