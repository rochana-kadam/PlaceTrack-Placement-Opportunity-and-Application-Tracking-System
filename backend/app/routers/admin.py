from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import limit_invite_accept, limit_invite_verify
from app.dependencies.auth import require_admin
from app.models.user import User
from app.schemas.admin import (
    AdminDashboardResponse,
    InviteAcceptRequest,
    InviteCreateRequest,
    InviteOut,
    InviteVerifyResponse,
    StaffMemberOut,
    StaffStatusUpdateRequest,
)
from app.schemas.auth import LoginResponse
from app.schemas.tpo_misc import (
    NotificationListResponse,
    NotificationOut,
    PasswordChangeRequest,
    ProfileUpdateRequest,
    SettingsResponse,
)
from app.services import admin_invite_service, tpo_notifications_settings_service

router = APIRouter(prefix="/admin", tags=["Admin"])
public_invites_router = APIRouter(prefix="/invites", tags=["Staff Invitations"])


@router.get("/dashboard", response_model=AdminDashboardResponse)
def admin_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> AdminDashboardResponse:
    return admin_invite_service.get_admin_dashboard(db, current_user)


@router.post("/invites", response_model=InviteOut, status_code=status.HTTP_201_CREATED)
def create_staff_invite(
    payload: InviteCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> InviteOut:
    return admin_invite_service.create_invite(db, current_user, payload)


@router.get("/invites", response_model=list[InviteOut])
def list_staff_invites(
    search: str = Query(default=""),
    role: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> list[InviteOut]:
    return admin_invite_service.list_invites(
        db, search=search, role_filter=role, status_filter=status_filter
    )


@router.post("/invites/{invite_id}/revoke", response_model=InviteOut)
def revoke_staff_invite(
    invite_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> InviteOut:
    return admin_invite_service.revoke_invite(db, current_user, invite_id)


@router.post("/invites/{invite_id}/resend", response_model=InviteOut)
def resend_staff_invite(
    invite_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> InviteOut:
    return admin_invite_service.resend_invite(db, current_user, invite_id)


@router.get("/staff", response_model=list[StaffMemberOut])
def list_staff(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> list[StaffMemberOut]:
    return admin_invite_service.list_staff_members(db)


@router.patch("/staff/{user_id}/status", response_model=StaffMemberOut)
def update_staff_member_status(
    user_id: int,
    payload: StaffStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> StaffMemberOut:
    return admin_invite_service.update_staff_status(
        db, current_user, user_id, payload.is_active
    )


@router.get("/notifications", response_model=NotificationListResponse)
def list_admin_notifications(
    tab: str = Query(default="all"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> NotificationListResponse:
    return tpo_notifications_settings_service.list_notifications(
        db=db, user=current_user, tab=tab, category="All Categories", page=page, page_size=page_size
    )


@router.patch("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_admin_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> NotificationOut:
    return tpo_notifications_settings_service.mark_notification_read(
        db, current_user, notification_id
    )


@router.post("/notifications/read-all")
def mark_all_admin_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> dict[str, int]:
    updated = tpo_notifications_settings_service.mark_all_notifications_read(db, current_user)
    return {"marked_read": updated}


@router.get("/settings", response_model=SettingsResponse)
def get_admin_settings(
    current_user: User = Depends(require_admin),
) -> SettingsResponse:
    return tpo_notifications_settings_service.get_settings(current_user).model_copy(
        update={"role_display": "System Administrator"}
    )


@router.put("/settings/profile", response_model=SettingsResponse)
def update_admin_profile(
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> SettingsResponse:
    return tpo_notifications_settings_service.update_profile(
        db, current_user, payload
    ).model_copy(update={"role_display": "System Administrator"})


@router.put("/settings/password")
def change_admin_password(
    payload: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> dict[str, str]:
    tpo_notifications_settings_service.change_password(db, current_user, payload)
    return {"message": "Password updated successfully."}


@public_invites_router.get(
    "/verify",
    response_model=InviteVerifyResponse,
    dependencies=[Depends(limit_invite_verify)],
)
def verify_invite(
    token: str = Query(default="", max_length=256),
    db: Session = Depends(get_db),
) -> InviteVerifyResponse:
    return admin_invite_service.verify_invite_token(db, token)


@public_invites_router.post(
    "/accept",
    response_model=LoginResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_invite_accept)],
)
def accept_invite(
    payload: InviteAcceptRequest,
    db: Session = Depends(get_db),
) -> LoginResponse:
    return admin_invite_service.accept_invite(db, payload)
