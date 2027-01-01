from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import settings

_password_hasher = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using Argon2."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain-text password against its Argon2 hash."""
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except VerifyMismatchError:
        return False


def create_access_token(subject: str, role: str, expires_delta: timedelta | None = None) -> str:
    """Create a signed JWT containing user ID and role."""
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    )
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "exp": expire,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token."""
    payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
    if payload.get("purpose") == "password_reset":
        raise jwt.InvalidTokenError("Password reset tokens cannot be used for API access.")
    return payload


def password_fingerprint(password_hash: str) -> str:
    """Short digest binding a reset token to the user's current password hash."""
    return hashlib.sha256(password_hash.encode("utf-8")).hexdigest()[:16]


def create_password_reset_token(
    subject: str, password_hash: str, expires_minutes: int = 15
) -> str:
    """Create a signed, single-use password reset token valid for 15 minutes."""
    expire = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    payload: dict[str, Any] = {
        "sub": subject,
        "purpose": "password_reset",
        "pwd_fp": password_fingerprint(password_hash),
        "exp": expire,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)


def decode_password_reset_token(token: str) -> dict[str, Any]:
    """Decode and verify a password reset token."""
    payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
    if payload.get("purpose") != "password_reset" or "pwd_fp" not in payload:
        raise jwt.InvalidTokenError("Invalid password reset token.")
    return payload


def generate_invite_token() -> str:
    """Generate a cryptographically secure random invitation token."""
    return secrets.token_urlsafe(32)


def hash_invite_token(raw_token: str) -> str:
    """Return the SHA-256 hex digest of an invitation token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
