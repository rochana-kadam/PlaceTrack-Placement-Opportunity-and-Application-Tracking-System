from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.tpo_misc import NotificationListResponse, NotificationOut
from app.services import tpo_notifications_settings_service

router = APIRouter(prefix="/tpo/notifications", tags=["TPO Notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    tab: str = Query(default="all"),
    category: str = Query(default="All Categories"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=6, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> NotificationListResponse:
    return tpo_notifications_settings_service.list_notifications(
        db=db,
        user=current_user,
        tab=tab,
        category=category,
        page=page,
        page_size=page_size,
    )


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> NotificationOut:
    return tpo_notifications_settings_service.mark_notification_read(
        db, current_user, notification_id
    )


@router.post("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> dict[str, int]:
    updated = tpo_notifications_settings_service.mark_all_notifications_read(db, current_user)
    return {"marked_read": updated}


@router.post("/scan-deadlines")
def scan_upcoming_deadlines(
    days_ahead: int = Query(default=7, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> dict[str, int]:
    return tpo_notifications_settings_service.generate_deadline_alerts(
        db, current_user, days_ahead=days_ahead
    )


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> Response:
    tpo_notifications_settings_service.delete_notification(db, current_user, notification_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
