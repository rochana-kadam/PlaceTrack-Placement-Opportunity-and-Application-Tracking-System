from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class RoleInvite(Base):
    """One-time staff invitation issued by an Admin for TPO or Placement Coordinator onboarding."""

    __tablename__ = "role_invites"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    target_role: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    department: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    def computed_status(self, now: datetime | None = None) -> str:
        """Derive invitation status: REVOKED, ACCEPTED, EXPIRED, or PENDING."""
        if self.revoked_at is not None:
            return "REVOKED"
        if self.used_at is not None:
            return "ACCEPTED"
        ref = _as_utc(now) or _utcnow()
        expires = _as_utc(self.expires_at)
        if expires is not None and expires <= ref:
            return "EXPIRED"
        return "PENDING"


class StaffProfile(Base):
    """Staff onboarding metadata for invited TPOs and Placement Coordinators."""

    __tablename__ = "staff_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    staff_code: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    department: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    invited_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    approved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
