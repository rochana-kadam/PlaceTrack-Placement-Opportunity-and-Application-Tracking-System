from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CampusDrive(Base):
    """Scheduled campus placement drive or TPO recruitment activity."""

    __tablename__ = "campus_drives"
    __table_args__ = (
        UniqueConstraint("company_id", "title", "drive_date", name="uq_company_drive_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    company_id: Mapped[int | None] = mapped_column(ForeignKey("companies.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    drive_date: Mapped[date] = mapped_column(Date, nullable=False)
    time_label: Mapped[str] = mapped_column(String(40), nullable=False, default="10:00 AM")
    location: Mapped[str] = mapped_column(String(160), nullable=False, default="Placement cell")
    activity_type: Mapped[str] = mapped_column(String(60), nullable=False, default="Drive")
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    company = relationship("Company", back_populates="drives")
