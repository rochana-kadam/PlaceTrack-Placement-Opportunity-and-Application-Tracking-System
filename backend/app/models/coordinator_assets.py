from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CoordinatorOpportunityAssignment(Base):
    """Maps opportunities assigned by the TPO to a Placement Coordinator."""

    __tablename__ = "coordinator_opportunity_assignments"
    __table_args__ = (
        UniqueConstraint("coordinator_id", "opportunity_id", name="uq_coordinator_opportunity"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    coordinator_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    opportunity_id: Mapped[int] = mapped_column(
        ForeignKey("job_opportunities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assigned_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CoordinatorInterview(Base):
    """Interview round scheduled and tracked by a Placement Coordinator."""

    __tablename__ = "coordinator_interviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    interview_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True
    )
    coordinator_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    interview_round: Mapped[str] = mapped_column(String(60), nullable=False)
    interview_date: Mapped[date] = mapped_column(Date, nullable=False)
    interview_time: Mapped[str] = mapped_column(String(16), nullable=False)
    interview_mode: Mapped[str] = mapped_column(String(20), nullable=False)
    meeting_link: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    venue: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    additional_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    interview_status: Mapped[str] = mapped_column(String(30), nullable=False, default="Scheduled", index=True)
    attendance: Mapped[str] = mapped_column(String(30), nullable=False, default="Pending")
    interview_result: Mapped[str] = mapped_column(String(60), nullable=False, default="Pending")
    remarks: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    history = relationship(
        "CoordinatorInterviewHistory",
        back_populates="interview",
        cascade="all, delete-orphan",
        order_by="CoordinatorInterviewHistory.updated_at.asc(), CoordinatorInterviewHistory.id.asc()",
    )


class CoordinatorInterviewHistory(Base):
    """Audit trail of interview scheduling, rescheduling, cancellation, and results."""

    __tablename__ = "coordinator_interview_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    interview_id: Mapped[int] = mapped_column(
        ForeignKey("coordinator_interviews.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event: Mapped[str] = mapped_column(String(60), nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False, default="")
    updated_by: Mapped[str] = mapped_column(String(120), nullable=False, default="Placement Coordinator")
    snapshot: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    interview = relationship("CoordinatorInterview", back_populates="history")


class SupportTicket(Base):
    """Student placement support ticket managed by a Coordinator."""

    __tablename__ = "support_tickets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_code: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assigned_coordinator_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    related_application_id: Mapped[int | None] = mapped_column(
        ForeignKey("applications.id", ondelete="SET NULL"), nullable=True
    )
    related_opportunity_id: Mapped[int | None] = mapped_column(
        ForeignKey("job_opportunities.id", ondelete="SET NULL"), nullable=True
    )
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False, default="General Queries")
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="Medium")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="Open", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    messages = relationship(
        "SupportTicketMessage",
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="SupportTicketMessage.created_at.asc(), SupportTicketMessage.id.asc()",
    )
    history = relationship(
        "SupportTicketHistory",
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="SupportTicketHistory.created_at.asc(), SupportTicketHistory.id.asc()",
    )


class SupportTicketMessage(Base):
    """Conversation message inside a support ticket."""

    __tablename__ = "support_ticket_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_id: Mapped[int] = mapped_column(
        ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sender_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    sender_role: Mapped[str] = mapped_column(String(30), nullable=False)
    sender_name: Mapped[str] = mapped_column(String(120), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    ticket = relationship("SupportTicket", back_populates="messages")


class SupportTicketHistory(Base):
    """Chronological timeline of support ticket status changes and escalations."""

    __tablename__ = "support_ticket_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_id: Mapped[int] = mapped_column(
        ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    action_type: Mapped[str] = mapped_column(String(40), nullable=False)
    previous_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    new_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    performed_by_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Placement Coordinator")
    performed_by_role: Mapped[str] = mapped_column(String(40), nullable=False, default="Placement Coordinator")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    ticket = relationship("SupportTicket", back_populates="history")
