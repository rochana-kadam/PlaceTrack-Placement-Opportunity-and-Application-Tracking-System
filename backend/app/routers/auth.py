import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_password_reset_token,
    decode_password_reset_token,
    hash_password,
    password_fingerprint,
)
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    LoginResponse,
    ResetPasswordRequest,
    UserSummary,
)
from app.services.auth_service import authenticate_user
from app.services.email_service import send_password_reset_email

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    """Authenticate a student or TPO user and issue a JWT."""
    return authenticate_user(db, payload)


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user)) -> UserSummary:
    """Return the currently authenticated user's profile."""
    return UserSummary.model_validate(current_user)


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)) -> dict[str, str]:
    """Acknowledge logout on the client."""
    return {"message": f"Signed out {current_user.email}."}


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest, db: Session = Depends(get_db)
) -> dict[str, str]:
    """Issue a time-limited single-use reset token without revealing account existence."""
    normalized_email = payload.email.strip().lower()
    if "@" not in normalized_email or "." not in normalized_email.rsplit("@", 1)[-1]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Enter a valid email address.",
        )
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is not None and user.is_active:
        reset_token = create_password_reset_token(str(user.id), user.password_hash)
        send_password_reset_email(user.email, reset_token)
    return {
        "message": (
            "If an active account exists for that email, a password reset link has been generated. "
            "Check your email (or the backend server console in local development)."
        )
    }


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest, db: Session = Depends(get_db)
) -> dict[str, str]:
    """Verify a single-use reset token and update the account password."""
    try:
        token_data = decode_password_reset_token(payload.token.strip())
        user_id = int(token_data["sub"])
        token_fp = token_data["pwd_fp"]
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has expired.",
        )
    user = db.get(User, user_id)
    if (
        user is None
        or not user.is_active
        or password_fingerprint(user.password_hash) != token_fp
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has already been used.",
        )
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully. You can now sign in."}
