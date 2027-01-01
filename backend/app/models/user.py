from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


DEFAULT_NOTIFICATION_PREFS = {
    "new_student_applications": True,
    "coordinator_status_updates": True,
    "new_opportunity_activity": False,
    "upcoming_deadlines": True,
    "student_account_restrictions": True,
    "important_announcements": True,
}

DEFAULT_ADMIN_PREFS = {
    "default_academic_year": "2026–2027",
    "default_application_view": "All Applications",
    "records_per_page": 25,
}


ROLE_STUDENT = "student"
ROLE_TPO = "tpo"
ROLE_COORDINATOR = "coordinator"
ROLE_ADMIN = "admin"
ALL_ROLES = (ROLE_STUDENT, ROLE_TPO, ROLE_COORDINATOR, ROLE_ADMIN)

# Canonical invitation target_role values mapped to stored users.role values.
INVITE_ROLE_TO_USER_ROLE = {
    "TPO": ROLE_TPO,
    "PLACEMENT_COORDINATOR": ROLE_COORDINATOR,
}


class User(Base):
    """Account record for students, TPOs, Placement Coordinators, and Admins."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), nullable=False, default="student")
    contact_number: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    institution: Mapped[str] = mapped_column(String(180), nullable=False, default="PlaceTrack College")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    deletion_requested: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    notification_preferences: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=lambda: dict(DEFAULT_NOTIFICATION_PREFS)
    )
    admin_preferences: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=lambda: dict(DEFAULT_ADMIN_PREFS)
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    student_profile = relationship("StudentProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
