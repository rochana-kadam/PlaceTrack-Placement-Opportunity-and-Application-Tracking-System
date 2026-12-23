from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StudentProfile(Base):
    """Student academic, eligibility, and placement status details."""

    __tablename__ = "student_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    student_code: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    course: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    academic_year: Mapped[str] = mapped_column(String(30), nullable=False, default="2026–2027")
    current_semester: Mapped[str] = mapped_column(String(40), nullable=False, default="Semester 1")
    tenth_school: Mapped[str] = mapped_column(String(150), nullable=False, default="")
    tenth_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    twelfth_college: Mapped[str] = mapped_column(String(150), nullable=False, default="")
    twelfth_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    grad_college: Mapped[str] = mapped_column(String(150), nullable=False, default="")
    grad_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    backlogs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    skills: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    resume_filename: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    is_eligible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    placement_status: Mapped[str] = mapped_column(String(30), nullable=False, default="Not Placed")
    placed_company: Mapped[str | None] = mapped_column(String(150), nullable=True)
    placed_month: Mapped[str | None] = mapped_column(String(20), nullable=True)
    gender: Mapped[str] = mapped_column(String(30), nullable=False, default="")
    city: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    linkedin_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    github_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    portfolio_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    profile_photo_storage: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user = relationship("User", back_populates="student_profile")
    applications = relationship("Application", back_populates="student", cascade="all, delete-orphan")
    academic_details = relationship("StudentAcademicDetails", back_populates="student", uselist=False, cascade="all, delete-orphan")
