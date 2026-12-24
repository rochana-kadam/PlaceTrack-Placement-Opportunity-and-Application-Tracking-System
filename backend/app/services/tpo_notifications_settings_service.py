import math

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.notification import Notification
from app.models.user import DEFAULT_ADMIN_PREFS, DEFAULT_NOTIFICATION_PREFS, User
from app.schemas.tpo_misc import (
    AdminPreferences,
    NotificationCounts,
    NotificationListResponse,
    NotificationOut,
    NotificationPreferences,
    PasswordChangeRequest,
    PreferencesUpdateRequest,
    ProfileUpdateRequest,
    SettingsResponse,
)
from app.services.audit_service import record_audit_log


def list_notifications(
    db: Session,
    user: User,
    tab: str = "all",
    category: str = "All Categories",
    page: int = 1,
    page_size: int = 6,
) -> NotificationListResponse:
    """List TPO notifications filtered by read tab and category."""
    base_items = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
    ).all()

    if category and category != "All Categories":
        category_items = [n for n in base_items if n.category == category]
    else:
        category_items = base_items

    counts = NotificationCounts(
        all=len(category_items),
        unread=sum(1 for n in category_items if not n.is_read),
        read=sum(1 for n in category_items if n.is_read),
    )

    if tab == "unread":
        filtered = [n for n in category_items if not n.is_read]
    elif tab == "read":
        filtered = [n for n in category_items if n.is_read]
    else:
        filtered = category_items

    total = len(filtered)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = filtered[start : start + page_size]

    return NotificationListResponse(
        counts=counts,
        items=[NotificationOut.model_validate(item) for item in page_items],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def mark_notification_read(db: Session, user: User, notification_id: int) -> NotificationOut:
    item = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user.id,
        )
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    item.is_read = True
    db.commit()
    db.refresh(item)
    return NotificationOut.model_validate(item)


def mark_all_notifications_read(db: Session, user: User) -> int:
    unread = db.scalars(
        select(Notification).where(
            Notification.user_id == user.id,
            Notification.is_read.is_(False),
        )
    ).all()
    for item in unread:
        item.is_read = True
    db.commit()
    return len(unread)


def delete_notification(db: Session, user: User, notification_id: int) -> None:
    item = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user.id,
        )
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    db.delete(item)
    db.commit()


def get_settings(user: User) -> SettingsResponse:
    notif_prefs = {**DEFAULT_NOTIFICATION_PREFS, **(user.notification_preferences or {})}
    admin_prefs = {**DEFAULT_ADMIN_PREFS, **(user.admin_preferences or {})}
    return SettingsResponse(
        name=user.name,
        email=user.email,
        contact_number=user.contact_number,
        role_display="Training & Placement Officer",
        institution=user.institution,
        deletion_requested=user.deletion_requested,
        notification_preferences=NotificationPreferences(**notif_prefs),
        admin_preferences=AdminPreferences(**admin_prefs),
    )


def update_profile(db: Session, user: User, payload: ProfileUpdateRequest) -> SettingsResponse:
    user.name = payload.name.strip()
    user.contact_number = payload.contact_number.strip()
    user.institution = payload.institution.strip() or "PlaceTrack College"
    record_audit_log(
        db,
        actor_id=user.id,
        action="UPDATE_TPO_PROFILE",
        entity_type="user",
        entity_id=user.id,
        details=f"Updated contact profile for {user.email}",
    )
    db.commit()
    db.refresh(user)
    return get_settings(user)


def change_password(db: Session, user: User, payload: PasswordChangeRequest) -> None:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirmation do not match.",
        )
    user.password_hash = hash_password(payload.new_password)
    record_audit_log(
        db,
        actor_id=user.id,
        action="CHANGE_PASSWORD",
        entity_type="user",
        entity_id=user.id,
        details="TPO password updated",
    )
    db.commit()


def update_preferences(
    db: Session, user: User, payload: PreferencesUpdateRequest
) -> SettingsResponse:
    user.notification_preferences = payload.notification_preferences.model_dump()
    user.admin_preferences = payload.admin_preferences.model_dump()
    record_audit_log(
        db,
        actor_id=user.id,
        action="UPDATE_TPO_PREFERENCES",
        entity_type="user",
        entity_id=user.id,
        details="Updated notification and administrative preferences",
    )
    db.commit()
    db.refresh(user)
    return get_settings(user)


def request_account_deletion(db: Session, user: User) -> SettingsResponse:
    user.deletion_requested = True
    record_audit_log(
        db,
        actor_id=user.id,
        action="REQUEST_ACCOUNT_DELETION",
        entity_type="user",
        entity_id=user.id,
        details=f"Institutional deletion authorization requested by {user.email}",
    )
    db.commit()
    db.refresh(user)
    return get_settings(user)


def generate_deadline_alerts(db: Session, actor: User, days_ahead: int = 7) -> dict[str, int]:
    """Create TPO deadline alert notifications for active opportunities closing within days_ahead."""
    from datetime import date, timedelta
    from app.models.job import JobOpportunity

    today = date.today()
    cutoff = today + timedelta(days=days_ahead)
    closing_jobs = db.scalars(
        select(JobOpportunity).where(
            JobOpportunity.status == "Active",
            JobOpportunity.deadline >= today,
            JobOpportunity.deadline <= cutoff,
        )
    ).all()

    existing_targets = {
        n.action_target
        for n in db.scalars(
            select(Notification).where(
                Notification.user_id == actor.id,
                Notification.category == "Deadlines & Reminders",
            )
        ).all()
    }

    created = 0
    for job in closing_jobs:
        target = f"/tpo/opportunities?search={job.company_name}"
        if target in existing_targets:
            continue
        days_left = (job.deadline - today).days
        db.add(
            Notification(
                user_id=actor.id,
                title=f"Upcoming Deadline: {job.company_name}",
                message=f"{job.title} closes in {days_left} day(s) on {job.deadline.isoformat()}.",
                category="Deadlines & Reminders",
                action_label="Review Opportunity",
                action_target=target,
                is_read=False,
            )
        )
        existing_targets.add(target)
        created += 1

    db.commit()
    return {"checked_active": len(closing_jobs), "alerts_created": created}
