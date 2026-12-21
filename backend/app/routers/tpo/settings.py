from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.tpo_misc import (
    PasswordChangeRequest,
    PreferencesUpdateRequest,
    ProfileUpdateRequest,
    SettingsResponse,
)
from app.services import tpo_notifications_settings_service

router = APIRouter(prefix="/tpo/settings", tags=["TPO Settings"])


@router.get("", response_model=SettingsResponse)
def get_settings(current_user: User = Depends(require_tpo)) -> SettingsResponse:
    return tpo_notifications_settings_service.get_settings(current_user)


@router.put("/profile", response_model=SettingsResponse)
def update_profile(
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> SettingsResponse:
    return tpo_notifications_settings_service.update_profile(db, current_user, payload)


@router.put("/password")
def change_password(
    payload: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> dict[str, str]:
    tpo_notifications_settings_service.change_password(db, current_user, payload)
    return {"message": "Password updated successfully."}


@router.put("/preferences", response_model=SettingsResponse)
def update_preferences(
    payload: PreferencesUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> SettingsResponse:
    return tpo_notifications_settings_service.update_preferences(db, current_user, payload)


@router.post("/deletion-request", response_model=SettingsResponse)
def request_deletion(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> SettingsResponse:
    return tpo_notifications_settings_service.request_account_deletion(db, current_user)
