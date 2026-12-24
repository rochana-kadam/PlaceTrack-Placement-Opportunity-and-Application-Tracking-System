from datetime import date, datetime, time as dt_time, timezone
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.application import Application, ApplicationStatusHistory
from app.models.coordinator_assets import (
    CoordinatorInterview,
    CoordinatorInterviewHistory,
    SupportTicket,
    SupportTicketHistory,
    SupportTicketMessage,
)
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.coordinator import (
    CoordinatorInterviewCreate,
    CoordinatorInterviewOut,
    CoordinatorInterviewResultRequest,
    CoordinatorInterviewUpdate,
    InterviewOverviewOut,
    InterviewWorkspaceResponse,
    PendingSchedulingItemOut,
    SupportEscalateRequest,
    SupportHistoryOut,
    SupportListResponse,
    SupportMessageOut,
    SupportResponseRequest,
    SupportStatusRequest,
    SupportSummaryOut,
    SupportTicketCreateRequest,
    SupportTicketOut,
)
from app.services.audit_service import record_audit_log
from app.services.coordinator_workspace_service import (
    assigned_opportunity_ids,
    get_scoped_application_or_404,
    to_interview_out,
)

ACTIVE_INTERVIEW_STATUSES = {"Scheduled", "Rescheduled"}
RESCHEDULABLE_INTERVIEW_STATUSES = {"Scheduled", "Rescheduled", "Cancelled"}

SUPPORT_TRANSITIONS: dict[str, set[str]] = {
    "Open": {"In Progress", "Waiting for Student", "Escalated", "Resolved", "Closed"},
    "In Progress": {"Open", "Waiting for Student", "Escalated", "Resolved", "Closed"},
    "Waiting for Student": {"Open", "In Progress", "Escalated", "Resolved", "Closed"},
    "Escalated": {"In Progress", "Waiting for Student", "Resolved", "Closed"},
    "Resolved": {"In Progress", "Closed"},
    "Closed": set(),
}


def _parse_schedule_dt(interview_date: date, interview_time: str) -> datetime:
    try:
        hour, minute = [int(p) for p in interview_time.split(":", 1)]
        return datetime.combine(interview_date, dt_time(hour=hour, minute=minute))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Interview time must follow HH:MM format.",
        ) from exc


def _validate_interview_fields(
    interview_date: date,
    interview_time: str,
    interview_mode: str,
    meeting_link: str,
    venue: str,
    *,
    require_future: bool = True,
) -> tuple[str, str]:
    scheduled_dt = _parse_schedule_dt(interview_date, interview_time)
    if require_future and scheduled_dt < datetime.now():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Interview date and time must be in the future.",
        )
    link_clean = (meeting_link or "").strip()
    venue_clean = (venue or "").strip()
    if interview_mode == "Online":
        if not link_clean.lower().startswith(("http://", "https://")):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Enter a valid meeting link starting with http:// or https://.",
            )
        return link_clean, ""
    if not venue_clean:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Enter the interview venue for Offline interviews.",
        )
    return "", venue_clean


def _get_interview_or_404(
    db: Session, coordinator: User, interview_identifier: str
) -> tuple[CoordinatorInterview, Application]:
    stmt = select(CoordinatorInterview).options(joinedload(CoordinatorInterview.history))
    if interview_identifier.isdigit():
        stmt = stmt.where(CoordinatorInterview.id == int(interview_identifier))
    else:
        stmt = stmt.where(CoordinatorInterview.interview_code == interview_identifier)

    interview = db.scalar(stmt)
    if interview is None or interview.coordinator_id != coordinator.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview record not found.",
        )
    app = get_scoped_application_or_404(db, coordinator.id, interview.application_id)
    return interview, app


def get_interview_workspace(db: Session, coordinator: User) -> InterviewWorkspaceResponse:
    opp_ids = assigned_opportunity_ids(db, coordinator.id)
    if not opp_ids:
        return InterviewWorkspaceResponse(
            overview=InterviewOverviewOut(total=0, upcoming=0, completed=0, pending=0),
            interviews=[],
            pending_scheduling=[],
        )

    interviews = db.scalars(
        select(CoordinatorInterview)
        .join(Application, CoordinatorInterview.application_id == Application.id)
        .where(
            CoordinatorInterview.coordinator_id == coordinator.id,
            Application.job_id.in_(opp_ids),
        )
        .options(joinedload(CoordinatorInterview.history))
        .order_by(
            CoordinatorInterview.interview_date.asc(),
            CoordinatorInterview.interview_time.asc(),
        )
    ).unique().all()

    interview_outs: list[CoordinatorInterviewOut] = []
    apps_with_active: set[int] = set()
    for iv in interviews:
        app = get_scoped_application_or_404(db, coordinator.id, iv.application_id)
        interview_outs.append(to_interview_out(iv, app))
        if iv.interview_status in ACTIVE_INTERVIEW_STATUSES:
            apps_with_active.add(iv.application_id)

    shortlisted_apps = db.scalars(
        select(Application)
        .where(
            Application.job_id.in_(opp_ids),
            Application.status == "Shortlisted",
        )
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
        .order_by(Application.applied_at.desc())
    ).all()

    pending_items = [
        PendingSchedulingItemOut(
            application_id=app.id,
            application_code=app.application_code,
            applied_at=app.applied_at,
            status=app.status,
            student_id=app.student_id,
            student_name=app.student.user.name,
            student_code=app.student.student_code,
            opportunity_id=app.job_id,
            company=app.job.company_name,
            role=app.job.title,
        )
        for app in shortlisted_apps
        if app.id not in apps_with_active
    ]

    today = date.today()
    upcoming_count = sum(
        1
        for iv in interviews
        if iv.interview_status in ACTIVE_INTERVIEW_STATUSES and iv.interview_date >= today
    )
    overview = InterviewOverviewOut(
        total=sum(1 for iv in interviews if iv.interview_status != "Cancelled"),
        upcoming=upcoming_count,
        completed=sum(1 for iv in interviews if iv.interview_status == "Completed"),
        pending=len(pending_items),
    )

    return InterviewWorkspaceResponse(
        overview=overview,
        interviews=interview_outs,
        pending_scheduling=pending_items,
    )


def get_interview_detail(
    db: Session, coordinator: User, interview_identifier: str
) -> CoordinatorInterviewOut:
    iv, app = _get_interview_or_404(db, coordinator, interview_identifier)
    return to_interview_out(iv, app)


def create_interview(
    db: Session, coordinator: User, payload: CoordinatorInterviewCreate
) -> CoordinatorInterviewOut:
    app = get_scoped_application_or_404(db, coordinator.id, payload.application_id)
    if app.status != "Shortlisted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only shortlisted applications can be scheduled.",
        )

    link_clean, venue_clean = _validate_interview_fields(
        payload.interview_date,
        payload.interview_time,
        payload.interview_mode,
        payload.meeting_link,
        payload.venue,
    )

    duplicate = db.scalar(
        select(CoordinatorInterview).where(
            CoordinatorInterview.application_id == app.id,
            CoordinatorInterview.interview_round == payload.interview_round,
            CoordinatorInterview.interview_status != "Cancelled",
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An interview for this application and round already exists. Reschedule or cancel it first.",
        )

    iv = CoordinatorInterview(
        interview_code=f"INT-{datetime.now().year}-{uuid4().hex[:6].upper()}",
        application_id=app.id,
        coordinator_id=coordinator.id,
        interview_round=payload.interview_round,
        interview_date=payload.interview_date,
        interview_time=payload.interview_time,
        interview_mode=payload.interview_mode,
        meeting_link=link_clean,
        venue=venue_clean,
        additional_instructions=payload.additional_instructions.strip(),
        interview_status="Scheduled",
        attendance="Pending",
        interview_result="Pending",
    )
    db.add(iv)
    db.flush()
    db.add(
        CoordinatorInterviewHistory(
            interview_id=iv.id,
            event="Scheduled",
            details=f"{payload.interview_round} scheduled for {payload.interview_date} at {payload.interview_time}",
            updated_by=coordinator.name,
            snapshot={
                "interview_round": payload.interview_round,
                "interview_date": payload.interview_date.isoformat(),
                "interview_time": payload.interview_time,
                "interview_mode": payload.interview_mode,
            },
        )
    )
    db.add(
        Notification(
            user_id=app.student.user_id,
            title=f"Interview scheduled: {payload.interview_round}",
            message=f"{app.job.company_name} ({app.job.title}) interview set for {payload.interview_date} at {payload.interview_time}.",
            category="Interview Reminders",
            action_label="View Interviews",
            action_target="student-interviews.html",
            is_read=False,
        )
    )
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="SCHEDULE_INTERVIEW",
        entity_type="interview",
        entity_id=iv.id,
        details=f"Scheduled {payload.interview_round} for {app.application_code}",
    )
    db.commit()
    return get_interview_detail(db, coordinator, str(iv.id))


def update_interview(
    db: Session,
    coordinator: User,
    interview_identifier: str,
    payload: CoordinatorInterviewUpdate,
) -> CoordinatorInterviewOut:
    iv, app = _get_interview_or_404(db, coordinator, interview_identifier)
    if iv.interview_status not in RESCHEDULABLE_INTERVIEW_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only a scheduled, rescheduled, or cancelled interview can be rescheduled.",
        )

    next_round = payload.interview_round or iv.interview_round
    next_date = payload.interview_date or iv.interview_date
    next_time = payload.interview_time or iv.interview_time
    next_mode = payload.interview_mode or iv.interview_mode
    next_link = payload.meeting_link if payload.meeting_link is not None else iv.meeting_link
    next_venue = payload.venue if payload.venue is not None else iv.venue

    link_clean, venue_clean = _validate_interview_fields(
        next_date, next_time, next_mode, next_link, next_venue
    )

    duplicate = db.scalar(
        select(CoordinatorInterview).where(
            CoordinatorInterview.id != iv.id,
            CoordinatorInterview.application_id == iv.application_id,
            CoordinatorInterview.interview_round == next_round,
            CoordinatorInterview.interview_status != "Cancelled",
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another active interview already exists for this application and round.",
        )

    prev_slot = f"{iv.interview_date} {iv.interview_time}"
    was_cancelled = iv.interview_status == "Cancelled"
    iv.interview_round = next_round
    iv.interview_date = next_date
    iv.interview_time = next_time
    iv.interview_mode = next_mode
    iv.meeting_link = link_clean
    iv.venue = venue_clean
    if payload.additional_instructions is not None:
        iv.additional_instructions = payload.additional_instructions.strip()
    iv.interview_status = "Rescheduled"

    db.add(
        CoordinatorInterviewHistory(
            interview_id=iv.id,
            event="Rescheduled",
            details=(
                f"Cancelled interview rescheduled to {next_date} {next_time}"
                if was_cancelled
                else f"Schedule changed from {prev_slot} to {next_date} {next_time}"
            ),
            updated_by=coordinator.name,
            snapshot={
                "interview_round": next_round,
                "interview_date": next_date.isoformat(),
                "interview_time": next_time,
                "interview_mode": next_mode,
            },
        )
    )
    db.add(
        Notification(
            user_id=app.student.user_id,
            title=f"Interview rescheduled: {next_round}",
            message=f"Updated {app.job.company_name} interview time: {next_date} at {next_time}.",
            category="Interview Reminders",
            action_label="View Interviews",
            action_target="student-interviews.html",
            is_read=False,
        )
    )
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="RESCHEDULE_INTERVIEW",
        entity_type="interview",
        entity_id=iv.id,
        details=f"Rescheduled {iv.interview_code} to {next_date} {next_time}",
    )
    db.commit()
    return get_interview_detail(db, coordinator, str(iv.id))


def update_interview_result(
    db: Session,
    coordinator: User,
    interview_identifier: str,
    payload: CoordinatorInterviewResultRequest,
) -> CoordinatorInterviewOut:
    iv, app = _get_interview_or_404(db, coordinator, interview_identifier)
    if iv.interview_status not in ACTIVE_INTERVIEW_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Results can only be recorded for active scheduled interviews.",
        )

    starts_at = _parse_schedule_dt(iv.interview_date, iv.interview_time)
    if starts_at > datetime.now():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Attendance and results can only be recorded after the interview time.",
        )
    if payload.attendance == "Absent" and payload.interview_result == "Selected for Next Round":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="An absent student cannot be selected for the next round.",
        )

    iv.attendance = payload.attendance
    iv.interview_result = payload.interview_result
    iv.remarks = payload.remarks.strip()
    iv.interview_status = "No Show" if payload.attendance == "Absent" else "Completed"

    next_app_status: str | None = None
    if (
        payload.attendance == "Attended"
        and payload.interview_result == "Selected for Next Round"
        and app.status in {"Shortlisted", "Assessment"}
    ):
        next_app_status = "Interview"
    elif (
        payload.interview_result == "Rejected"
        and app.status in {"Shortlisted", "Assessment", "Interview"}
    ):
        next_app_status = "Rejected"

    if next_app_status:
        app.status = next_app_status
        db.add(
            ApplicationStatusHistory(
                application_id=app.id,
                status=next_app_status,
                remarks=iv.remarks or f"Interview result: {payload.interview_result}",
                changed_by=coordinator.id,
            )
        )

    db.add(
        CoordinatorInterviewHistory(
            interview_id=iv.id,
            event="Result Recorded",
            details=f"{payload.attendance} · {payload.interview_result}",
            updated_by=coordinator.name,
            snapshot={
                "attendance": payload.attendance,
                "interview_result": payload.interview_result,
            },
        )
    )
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="RECORD_INTERVIEW_RESULT",
        entity_type="interview",
        entity_id=iv.id,
        details=f"{iv.interview_code}: {payload.attendance} - {payload.interview_result}",
    )
    db.commit()
    return get_interview_detail(db, coordinator, str(iv.id))


def cancel_interview(
    db: Session, coordinator: User, interview_identifier: str
) -> CoordinatorInterviewOut:
    iv, app = _get_interview_or_404(db, coordinator, interview_identifier)
    if iv.interview_status not in ACTIVE_INTERVIEW_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only a scheduled interview can be cancelled.",
        )

    iv.interview_status = "Cancelled"
    db.add(
        CoordinatorInterviewHistory(
            interview_id=iv.id,
            event="Cancelled",
            details="Interview cancelled by coordinator.",
            updated_by=coordinator.name,
            snapshot={},
        )
    )
    db.add(
        Notification(
            user_id=app.student.user_id,
            title=f"Interview cancelled: {iv.interview_round}",
            message=f"The scheduled {app.job.company_name} interview on {iv.interview_date} was cancelled.",
            category="Interview Reminders",
            action_label="View Interviews",
            action_target="student-interviews.html",
            is_read=False,
        )
    )
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="CANCEL_INTERVIEW",
        entity_type="interview",
        entity_id=iv.id,
        details=f"Cancelled interview {iv.interview_code}",
    )
    db.commit()
    return get_interview_detail(db, coordinator, str(iv.id))


def _to_support_ticket_out(db: Session, ticket: SupportTicket) -> SupportTicketOut:
    stud = db.scalar(
        select(StudentProfile)
        .where(StudentProfile.id == ticket.student_id)
        .options(joinedload(StudentProfile.user))
    )
    opp = (
        db.get(JobOpportunity, ticket.related_opportunity_id)
        if ticket.related_opportunity_id
        else None
    )
    return SupportTicketOut(
        id=ticket.id,
        ticket_id=ticket.ticket_code,
        student_id=ticket.student_id,
        student_name=stud.user.name if stud else "Student",
        student_code=stud.student_code if stud else "",
        student_email=stud.user.email if stud else "",
        student_phone=stud.user.contact_number if stud else "",
        related_application_id=ticket.related_application_id,
        related_opportunity_id=ticket.related_opportunity_id,
        related_company=opp.company_name if opp else None,
        related_role=opp.title if opp else None,
        subject=ticket.subject,
        category=ticket.category,
        priority=ticket.priority,
        description=ticket.description,
        status=ticket.status,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        resolved_at=ticket.resolved_at,
        messages=[
            SupportMessageOut(
                id=m.id,
                sender_role=m.sender_role,
                sender_name=m.sender_name,
                message=m.message,
                created_at=m.created_at,
            )
            for m in ticket.messages
        ],
        history=[
            SupportHistoryOut(
                id=h.id,
                action_type=h.action_type,
                previous_status=h.previous_status,
                new_status=h.new_status,
                description=h.description,
                performed_by_name=h.performed_by_name,
                performed_by_role=h.performed_by_role,
                created_at=h.created_at,
            )
            for h in ticket.history
        ],
    )


def _get_ticket_or_404(
    db: Session, coordinator: User, ticket_identifier: str
) -> SupportTicket:
    stmt = select(SupportTicket).options(
        joinedload(SupportTicket.messages),
        joinedload(SupportTicket.history),
    )
    if ticket_identifier.isdigit():
        stmt = stmt.where(SupportTicket.id == int(ticket_identifier))
    else:
        stmt = stmt.where(SupportTicket.ticket_code == ticket_identifier)

    ticket = db.scalar(stmt)
    if ticket is None or (
        ticket.assigned_coordinator_id not in (None, coordinator.id)
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support request not found for this coordinator.",
        )
    return ticket


def list_support_tickets(db: Session, coordinator: User) -> SupportListResponse:
    tickets = db.scalars(
        select(SupportTicket)
        .where(SupportTicket.assigned_coordinator_id == coordinator.id)
        .options(
            joinedload(SupportTicket.messages),
            joinedload(SupportTicket.history),
        )
        .order_by(SupportTicket.created_at.desc(), SupportTicket.id.desc())
    ).unique().all()

    summary = SupportSummaryOut(
        total=len(tickets),
        open=sum(1 for t in tickets if t.status == "Open"),
        in_progress=sum(1 for t in tickets if t.status == "In Progress"),
        resolved=sum(1 for t in tickets if t.status in {"Resolved", "Closed"}),
    )
    return SupportListResponse(
        summary=summary,
        items=[_to_support_ticket_out(db, t) for t in tickets],
    )


def get_support_ticket_detail(
    db: Session, coordinator: User, ticket_identifier: str
) -> SupportTicketOut:
    ticket = _get_ticket_or_404(db, coordinator, ticket_identifier)
    return _to_support_ticket_out(db, ticket)


def create_support_ticket(
    db: Session, coordinator: User, payload: SupportTicketCreateRequest
) -> SupportTicketOut:
    stud = db.scalar(
        select(StudentProfile)
        .where(StudentProfile.id == payload.student_id)
        .options(joinedload(StudentProfile.user))
    )
    if stud is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found.",
        )

    code = f"SUP-{uuid4().hex[:6].upper()}"
    ticket = SupportTicket(
        ticket_code=code,
        student_id=stud.id,
        assigned_coordinator_id=coordinator.id,
        related_application_id=payload.related_application_id,
        related_opportunity_id=payload.related_opportunity_id,
        subject=payload.subject.strip(),
        category=payload.category,
        priority=payload.priority,
        description=payload.description.strip(),
        status="Open",
    )
    db.add(ticket)
    db.flush()
    db.add(
        SupportTicketMessage(
            ticket_id=ticket.id,
            sender_user_id=stud.user_id,
            sender_role="student",
            sender_name=stud.user.name,
            message=ticket.description,
        )
    )
    db.add(
        SupportTicketHistory(
            ticket_id=ticket.id,
            action_type="submitted",
            previous_status=None,
            new_status="Open",
            description="Support request submitted by student.",
            performed_by_name=stud.user.name,
            performed_by_role="Student",
        )
    )
    db.add(
        Notification(
            user_id=coordinator.id,
            title="New student support request received",
            message=f"{stud.user.name} submitted '{ticket.subject}'.",
            category="studentSupportRequests",
            action_label="Open Ticket",
            action_target=f"/coordinator/support/{code}",
            is_read=False,
        )
    )
    db.commit()
    return get_support_ticket_detail(db, coordinator, str(ticket.id))


def add_support_response(
    db: Session,
    coordinator: User,
    ticket_identifier: str,
    payload: SupportResponseRequest,
) -> SupportTicketOut:
    ticket = _get_ticket_or_404(db, coordinator, ticket_identifier)
    message_clean = payload.message.strip()
    if not message_clean:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Enter a response before sending.",
        )

    db.add(
        SupportTicketMessage(
            ticket_id=ticket.id,
            sender_user_id=coordinator.id,
            sender_role="coordinator",
            sender_name=coordinator.name,
            message=message_clean,
        )
    )
    db.add(
        SupportTicketHistory(
            ticket_id=ticket.id,
            action_type="response_sent",
            previous_status=ticket.status,
            new_status=ticket.status,
            description="Coordinator sent a response.",
            performed_by_name=coordinator.name,
            performed_by_role="Placement Coordinator",
        )
    )
    ticket.updated_at = datetime.now(timezone.utc)
    student_profile = db.get(StudentProfile, ticket.student_id)
    if student_profile is not None:
        db.add(
            Notification(
                user_id=student_profile.user_id,
                title=f"Support reply: {ticket.ticket_code}",
                message=f"{coordinator.name} replied on '{ticket.subject}'.",
                category="Support Updates",
                action_label="View Ticket",
                action_target="student-support.html",
                is_read=False,
            )
        )
    db.commit()
    return get_support_ticket_detail(db, coordinator, str(ticket.id))


def update_support_status(
    db: Session,
    coordinator: User,
    ticket_identifier: str,
    payload: SupportStatusRequest,
) -> SupportTicketOut:
    ticket = _get_ticket_or_404(db, coordinator, ticket_identifier)
    prev_status = ticket.status
    if payload.status == prev_status:
        return _to_support_ticket_out(db, ticket)

    allowed = SUPPORT_TRANSITIONS.get(prev_status, set())
    if payload.status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A {prev_status} request cannot move to {payload.status}.",
        )

    now_utc = datetime.now(timezone.utc)
    ticket.status = payload.status
    ticket.updated_at = now_utc
    if payload.status == "Resolved":
        ticket.resolved_at = now_utc

    db.add(
        SupportTicketHistory(
            ticket_id=ticket.id,
            action_type="status_changed",
            previous_status=prev_status,
            new_status=payload.status,
            description=f"Status changed from {prev_status} to {payload.status}.",
            performed_by_name=coordinator.name,
            performed_by_role="Placement Coordinator",
        )
    )
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="UPDATE_SUPPORT_TICKET_STATUS",
        entity_type="support_ticket",
        entity_id=ticket.id,
        details=f"{ticket.ticket_code}: {prev_status} -> {payload.status}",
    )
    student_profile = db.get(StudentProfile, ticket.student_id)
    if student_profile is not None:
        db.add(
            Notification(
                user_id=student_profile.user_id,
                title=f"Support ticket {payload.status}: {ticket.ticket_code}",
                message=f"'{ticket.subject}' status updated from {prev_status} to {payload.status}.",
                category="Support Updates",
                action_label="View Ticket",
                action_target="student-support.html",
                is_read=False,
            )
        )
    db.commit()
    return get_support_ticket_detail(db, coordinator, str(ticket.id))


def escalate_support_ticket(
    db: Session,
    coordinator: User,
    ticket_identifier: str,
    payload: SupportEscalateRequest,
) -> SupportTicketOut:
    ticket = _get_ticket_or_404(db, coordinator, ticket_identifier)
    if ticket.status in {"Resolved", "Closed"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Reopen the request as In Progress before escalating it.",
        )

    prev_status = ticket.status
    ticket.status = "Escalated"
    ticket.updated_at = datetime.now(timezone.utc)
    reason_clean = payload.reason.strip()
    remarks_clean = payload.remarks.strip()
    desc = f"Escalated to TPO: {reason_clean}" + (f" — {remarks_clean}" if remarks_clean else "")

    db.add(
        SupportTicketHistory(
            ticket_id=ticket.id,
            action_type="escalated",
            previous_status=prev_status,
            new_status="Escalated",
            description=desc,
            performed_by_name=coordinator.name,
            performed_by_role="Placement Coordinator",
        )
    )

    tpo_users = db.scalars(select(User).where(User.role == "tpo", User.is_active.is_(True))).all()
    for tpo in tpo_users:
        db.add(
            Notification(
                user_id=tpo.id,
                title=f"Coordinator Escalated Support Ticket {ticket.ticket_code}",
                message=f"{coordinator.name} escalated '{ticket.subject}': {reason_clean}",
                category="Coordinator Updates",
                action_label="Review Students",
                action_target="/tpo/students",
                is_read=False,
            )
        )

    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="ESCALATE_SUPPORT_TICKET",
        entity_type="support_ticket",
        entity_id=ticket.id,
        details=f"{ticket.ticket_code}: {desc}",
    )
    db.commit()
    return get_support_ticket_detail(db, coordinator, str(ticket.id))


def export_coordinator_interviews_csv(db: Session, coordinator: User) -> tuple[str, str]:
    """Export scheduled and completed interviews for assigned opportunities as CSV."""
    import csv
    import io

    workspace = get_interview_workspace(db, coordinator)
    buf = io.StringIO()
    buf.write("\ufeff")
    writer = csv.writer(buf)
    writer.writerow(
        ["Interview ID", "Application Code", "Student", "Company", "Role", "Round", "Date", "Time", "Mode", "Status", "Result"]
    )
    for item in workspace.interviews:
        writer.writerow(
            [
                item.interview_id,
                item.application_code,
                item.student_name,
                item.company,
                item.role,
                item.interview_round,
                item.interview_date.isoformat(),
                item.interview_time,
                item.interview_mode,
                item.interview_status,
                item.interview_result,
            ]
        )
    return buf.getvalue(), "coordinator_interviews_export.csv"
