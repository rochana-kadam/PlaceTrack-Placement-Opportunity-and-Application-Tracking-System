from datetime import datetime, timezone
from sqlalchemy import Date, DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base

def now(): return datetime.now(timezone.utc)

class StudentSkill(Base):
    __tablename__ = "student_skills"
    __table_args__ = (UniqueConstraint("student_id", "category", "skill_name", name="uq_student_skill"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.id", ondelete="CASCADE"))
    skill_name: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="Other")

class Resume(Base):
    __tablename__ = "student_resumes"
    __table_args__ = (
        UniqueConstraint("student_id", name="uq_student_resume_owner"),
        UniqueConstraint("storage_name", name="uq_student_resume_storage"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.id", ondelete="CASCADE"))
    file_name: Mapped[str] = mapped_column(String(200), nullable=False)
    storage_name: Mapped[str] = mapped_column(String(255), nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class StudentAcademicDetails(Base):
    __tablename__ = "student_academic_details"
    __table_args__ = (UniqueConstraint("student_id", name="uq_student_academic_owner"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.id", ondelete="CASCADE"))
    details: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    student = relationship("StudentProfile", back_populates="academic_details")

class Certification(Base):
    __tablename__ = "student_certifications"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    issuer: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    issue_date: Mapped[Date | None] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[Date | None] = mapped_column(Date, nullable=True)
    credential_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")

class StudentProject(Base):
    __tablename__ = "student_projects"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    technologies: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    project_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")

class SavedOpportunity(Base):
    __tablename__ = "student_saved_opportunities"
    __table_args__ = (UniqueConstraint("student_id", "opportunity_id", name="uq_student_saved_opportunity"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.id", ondelete="CASCADE"))
    opportunity_id: Mapped[int] = mapped_column(ForeignKey("job_opportunities.id", ondelete="CASCADE"), index=True)
