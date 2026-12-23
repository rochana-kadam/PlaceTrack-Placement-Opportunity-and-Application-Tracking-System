from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.notification import Notification
from app.models.user import User
from app.schemas.coordinator import (
    CoordinatorNotificationListOut,
    CoordinatorNotificationOut,
    CoordinatorPasswordChange,
    CoordinatorProfileUpdate,
    CoordinatorSummaryOut,
)
from app.services.audit_service import record_audit_log
from app.services.coordinator_workspace_service import coordinator_summary

COORDINATOR_PREFERENCE_DEFAULTS: dict[str, bool] = {
    "newStudentApplications": True,
    "studentShortlistedUpdates": True,
    "interviewScheduling": True,
    "interviewRescheduling": True,
    "interviewResults": True,
    "assignedOpportunities": True,
    "studentSupportRequests": True,
}


def _to_notification_out(n: Notification) -> CoordinatorNotificationOut:
    target = n.action_target or ""
    if "/applications/" in target:
        rec_type = "application"
    elif "/interviews/" in target:
        rec_type = "interview"
    elif "/support/" in target:
        rec_type = "support"
    else:
        rec_type = "opportunity"
    rec_id = target.split("/")[-1] if target else ""
    return CoordinatorNotificationOut(
        id=n.id,
        notification_id=f"CN-{n.id}",
        notification_type=n.category,
        title=n.title,
        message=n.message,
        related_record_type=rec_type,
        related_record_id=rec_id,
        related_record_label=n.action_label or n.category,
        is_read=n.is_read,
        created_at=n.created_at,
    )


def list_notifications(db: Session, coordinator: User) -> CoordinatorNotificationListOut:
    items = db.scalars(
        select(Notification)
        .where(Notification.user_id == coordinator.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
    ).all()
    unread_count = sum(1 for item in items if not item.is_read)
    return CoordinatorNotificationListOut(
        unread_count=unread_count,
        items=[_to_notification_out(item) for item in items],
    )


def unread_notification_count(db: Session, coordinator: User) -> int:
    return (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == coordinator.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )


def mark_notification_read(
    db: Session, coordinator: User, notification_id: str
) -> CoordinatorNotificationOut:
    clean_id = notification_id.removeprefix("CN-")
    if not clean_id.isdigit():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found for this coordinator.",
        )
    item = db.scalar(
        select(Notification).where(
            Notification.id == int(clean_id),
            Notification.user_id == coordinator.id,
        )
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found for this coordinator.",
        )
    item.is_read = True
    db.commit()
    db.refresh(item)
    return _to_notification_out(item)


def mark_all_notifications_read(db: Session, coordinator: User) -> int:
    items = db.scalars(
        select(Notification).where(
            Notification.user_id == coordinator.id,
            Notification.is_read.is_(False),
        )
    ).all()
    for item in items:
        item.is_read = True
    db.commit()
    return 0


def get_profile(coordinator: User) -> CoordinatorSummaryOut:
    return coordinator_summary(coordinator)


def update_profile(
    db: Session, coordinator: User, payload: CoordinatorProfileUpdate
) -> CoordinatorSummaryOut:
    coordinator.name = payload.full_name.strip()
    coordinator.contact_number = payload.contact_number
    coordinator.institution = payload.department.strip()
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="UPDATE_COORDINATOR_PROFILE",
        entity_type="user",
        entity_id=coordinator.id,
        details=f"Updated coordinator profile for {coordinator.email}",
    )
    db.commit()
    db.refresh(coordinator)
    return coordinator_summary(coordinator)


def get_preferences(coordinator: User) -> dict[str, bool]:
    stored = dict(coordinator.notification_preferences or {})
    return {
        key: bool(stored.get(key, default))
        for key, default in COORDINATOR_PREFERENCE_DEFAULTS.items()
    }


def update_preferences(
    db: Session, coordinator: User, changes: dict[str, bool]
) -> dict[str, bool]:
    merged = dict(coordinator.notification_preferences or {})
    for key in COORDINATOR_PREFERENCE_DEFAULTS:
        if key in changes:
            merged[key] = bool(changes[key])
    coordinator.notification_preferences = merged
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="UPDATE_COORDINATOR_PREFERENCES",
        entity_type="user",
        entity_id=coordinator.id,
        details="Updated coordinator notification preferences",
    )
    db.commit()
    db.refresh(coordinator)
    return get_preferences(coordinator)


def change_password(
    db: Session, coordinator: User, payload: CoordinatorPasswordChange
) -> None:
    if not verify_password(payload.current_password, coordinator.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirmation do not match.",
        )
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choose a new password different from the current password.",
        )
    coordinator.password_hash = hash_password(payload.new_password)
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="CHANGE_COORDINATOR_PASSWORD",
        entity_type="user",
        entity_id=coordinator.id,
        details="Coordinator updated password",
    )
    db.commit()


def request_account_deletion(db: Session, coordinator: User) -> dict[str, str]:
    coordinator.deletion_requested = True
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="REQUEST_COORDINATOR_DELETION",
        entity_type="user",
        entity_id=coordinator.id,
        details=f"Coordinator {coordinator.email} requested account removal review",
    )
    db.commit()
    return {
        "status": "requested",
        "message": "Institutional authorization request recorded for TPO review.",
    }
