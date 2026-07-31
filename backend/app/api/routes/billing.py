from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user, require_role
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import RoleType
from app.schemas.billing import BillingSummaryResponse, UpdateBillingPlanRequest
from app.services.organization_service import OrganizationService

router = APIRouter(prefix="/billing", tags=["billing"])


@router.get("/summary", response_model=BillingSummaryResponse)
def billing_summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BillingSummaryResponse:
    service = OrganizationService(db)
    return service.get_billing_summary(user.organization_id)


@router.put("/plan", response_model=BillingSummaryResponse)
def update_plan(
    payload: UpdateBillingPlanRequest,
    user: User = Depends(require_role({RoleType.ADMIN})),
    db: Session = Depends(get_db),
) -> BillingSummaryResponse:
    service = OrganizationService(db)
    try:
        service.update_subscription(
            organization_id=user.organization_id,
            plan=payload.subscription_plan,
            status=payload.subscription_status,
            monthly_token_quota=payload.monthly_token_quota,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    return service.get_billing_summary(user.organization_id)
