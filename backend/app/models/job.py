from datetime import date, datetime, timezone

from sqlalchemy import JSON, Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class JobOpportunity(Base):
    """Placement or internship opportunity managed by the TPO."""

    __tablename__ = "job_opportunities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False)
    company_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    job_type: Mapped[str] = mapped_column(String(40), nullable=False, default="Full-time")
    work_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="On-site")
    location: Mapped[str] = mapped_column(String(140), nullable=False, default="")
    salary_package: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    deadline: Mapped[date] = mapped_column(Date, nullable=False)
    external_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="Draft", index=True)
    min_10th_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    min_12th_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    min_grad_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    eligible_courses: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    required_skills: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    additional_requirements: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    company = relationship("Company", back_populates="opportunities")
    applications = relationship("Application", back_populates="job")
