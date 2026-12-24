from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.application import Application, ApplicationStatusHistory
from app.models.coordinator_assets import (
    CoordinatorInterview,
    CoordinatorOpportunityAssignment,
)
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_assets import Certification, Resume
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.coordinator import (
    CoordinatorAnalyticsOut,
    CoordinatorApplicationDetailOut,
    CoordinatorApplicationHistoryOut,
    CoordinatorApplicationRowOut,
    CoordinatorCertOut,
    CoordinatorDashboardKPIs,
    CoordinatorDashboardResponse,
    CoordinatorInterviewHistoryOut,
    CoordinatorInterviewOut,
    CoordinatorNotificationOut,
    CoordinatorOpportunityOut,
    CoordinatorReviewRequest,
    CoordinatorSummaryOut,
    StatusBreakdownItem,
)
from app.services.audit_service import record_audit_log

ALLOWED_TRANSITIONS: dict[str, list[str]] = {
    "Applied": ["Under Review", "Shortlisted", "Assessment", "Interview", "Selected", "Offer", "Rejected", "Withdrawn"],
    "Under Review": ["Shortlisted", "Assessment", "Interview", "Selected", "Offer", "Rejected", "Withdrawn"],
    "Assessment": ["Shortlisted", "Interview", "Selected", "Offer", "Rejected", "Withdrawn"],
    "Shortlisted": ["Assessment", "Interview", "Selected", "Offer", "Rejected", "Withdrawn"],
    "Interview": ["Selected", "Offer", "Rejected", "Withdrawn"],
    "Selected": ["Withdrawn"],
    "Offer": ["Withdrawn"],
    "Rejected": [],
    "Withdrawn": [],
}

TERMINAL_TRANSITIONS: set[str] = {"Rejected", "Withdrawn"}


def coordinator_summary(user: User) -> CoordinatorSummaryOut:
    return CoordinatorSummaryOut(
        coordinator_id=f"CO-{user.id:02d}",
        full_name=user.name,
        email=user.email,
        contact_number=user.contact_number,
        designation="Placement Coordinator",
        department=user.institution or "Placement Office",
    )


def assigned_opportunity_ids(db: Session, coordinator_id: int) -> set[int]:
    rows = db.scalars(
        select(CoordinatorOpportunityAssignment.opportunity_id).where(
            CoordinatorOpportunityAssignment.coordinator_id == coordinator_id
        )
    ).all()
    return set(rows)


def get_scoped_application_or_404(
    db: Session, coordinator_id: int, application_id: int
) -> Application:
    assigned_ids = assigned_opportunity_ids(db, coordinator_id)
    app = db.scalar(
        select(Application)
        .where(Application.id == application_id)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
            joinedload(Application.history),
        )
    )
    if app is None or app.job_id not in assigned_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application is not assigned to your coordinator account.",
        )
    return app


def _to_opportunity_out(job: JobOpportunity, app_count: int) -> CoordinatorOpportunityOut:
    return CoordinatorOpportunityOut(
        id=job.id,
        company=job.company_name,
        role=job.title,
        job_type=job.job_type,
        work_mode=job.work_mode or "On-site",
        location=job.location,
        salary_package=job.salary_package,
        deadline=job.deadline,
        status=job.status,
        description=job.description,
        applications_count=app_count,
        eligible_courses=list(job.eligible_courses or []),
        required_skills=list(job.required_skills or []),
    )


def to_application_row(app: Application) -> CoordinatorApplicationRowOut:
    return CoordinatorApplicationRowOut(
        id=app.id,
        application_code=app.application_code,
        student_id=app.student_id,
        student_code=app.student.student_code,
        student_name=app.student.user.name,
        course=app.student.course,
        opportunity_id=app.job_id,
        company=app.job.company_name,
        role=app.job.title,
        applied_at=app.applied_at,
        status=app.status,
    )


def to_interview_out(interview: CoordinatorInterview, app: Application) -> CoordinatorInterviewOut:
    return CoordinatorInterviewOut(
        id=interview.id,
        interview_id=interview.interview_code,
        application_id=app.id,
        application_code=app.application_code,
        student_id=app.student_id,
        student_name=app.student.user.name,
        student_code=app.student.student_code,
        opportunity_id=app.job_id,
        company=app.job.company_name,
        role=app.job.title,
        interview_round=interview.interview_round,
        interview_date=interview.interview_date,
        interview_time=interview.interview_time,
        interview_mode=interview.interview_mode,
        meeting_link=interview.meeting_link,
        venue=interview.venue,
        additional_instructions=interview.additional_instructions,
        interview_status=interview.interview_status,
        attendance=interview.attendance,
        interview_result=interview.interview_result,
        remarks=interview.remarks,
        created_at=interview.created_at,
        updated_at=interview.updated_at,
        history=[
            CoordinatorInterviewHistoryOut(
                id=h.id,
                event=h.event,
                details=h.details,
                updated_by=h.updated_by,
                updated_at=h.updated_at,
            )
            for h in interview.history
        ],
    )


def list_assigned_opportunities(db: Session, coordinator: User) -> list[CoordinatorOpportunityOut]:
    opp_ids = assigned_opportunity_ids(db, coordinator.id)
    if not opp_ids:
        return []
    jobs = db.scalars(
        select(JobOpportunity)
        .where(JobOpportunity.id.in_(opp_ids))
        .order_by(JobOpportunity.deadline.asc(), JobOpportunity.id.desc())
    ).all()
    counts = dict(
        db.execute(
            select(Application.job_id, func.count(Application.id))
            .where(Application.job_id.in_(opp_ids))
            .group_by(Application.job_id)
        ).all()
    )
    return [_to_opportunity_out(j, counts.get(j.id, 0)) for j in jobs]


def get_assigned_opportunity_detail(
    db: Session, coordinator: User, opportunity_id: int
) -> CoordinatorOpportunityOut:
    opp_ids = assigned_opportunity_ids(db, coordinator.id)
    job = db.get(JobOpportunity, opportunity_id)
    if job is None or job.id not in opp_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assigned opportunity not found.",
        )
    count = (
        db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id))
        or 0
    )
    return _to_opportunity_out(job, count)


def list_applications(
    db: Session, coordinator: User, status_filter: str = "All", search: str = ""
) -> list[CoordinatorApplicationRowOut]:
    opp_ids = assigned_opportunity_ids(db, coordinator.id)
    if not opp_ids:
        return []
    stmt = (
        select(Application)
        .where(Application.job_id.in_(opp_ids))
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
        .order_by(Application.applied_at.desc(), Application.id.desc())
    )
    apps = db.scalars(stmt).all()
    term = search.strip().lower()
    results: list[CoordinatorApplicationRowOut] = []
    for app in apps:
        if status_filter and status_filter != "All" and app.status != status_filter:
            continue
        if term:
            haystack = (
                f"{app.student.user.name} {app.student.student_code} "
                f"{app.job.company_name} {app.job.title} {app.application_code} {app.status}"
            ).lower()
            if term not in haystack:
                continue
        results.append(to_application_row(app))
    return results


def get_application_detail(
    db: Session, coordinator: User, application_id: int
) -> CoordinatorApplicationDetailOut:
    app = get_scoped_application_or_404(db, coordinator.id, application_id)
    prof = app.student
    user = prof.user
    job = app.job

    certs = db.scalars(
        select(Certification).where(Certification.student_id == prof.id)
    ).all()
    resume_row = db.scalar(select(Resume).where(Resume.student_id == prof.id))
    actor_ids = {h.changed_by for h in app.history if h.changed_by is not None}
    actor_map = (
        {u.id: u.name for u in db.scalars(select(User).where(User.id.in_(actor_ids))).all()}
        if actor_ids
        else {}
    )

    history_out: list[CoordinatorApplicationHistoryOut] = []
    prev_status: str | None = None
    for entry in sorted(app.history, key=lambda h: (h.created_at, h.id)):
        history_out.append(
            CoordinatorApplicationHistoryOut(
                history_id=entry.id,
                previous_status=prev_status,
                new_status=entry.status,
                remarks=entry.remarks,
                updated_by=actor_map.get(entry.changed_by, user.name if prev_status is None else "Placement Team"),
                updated_at=entry.created_at,
            )
        )
        prev_status = entry.status

    allowed = [app.status] + [
        st for st in ALLOWED_TRANSITIONS.get(app.status, []) if st not in ("Selected",)
    ]
    # Include Selected internally if currently Selected
    if app.status == "Selected" and "Selected" not in allowed:
        allowed.insert(0, "Selected")

    return CoordinatorApplicationDetailOut(
        id=app.id,
        application_code=app.application_code,
        status=app.status,
        applied_at=app.applied_at,
        student_id=prof.id,
        student_code=prof.student_code,
        student_name=user.name,
        email=user.email,
        contact_number=user.contact_number,
        course=prof.course,
        academic_year=prof.academic_year,
        tenth_pct=prof.tenth_pct,
        twelfth_pct=prof.twelfth_pct,
        grad_pct=prof.grad_pct,
        backlogs=prof.backlogs,
        skills=list(prof.skills or []),
        certifications=[CoordinatorCertOut(name=c.name, issuer=c.issuer) for c in certs],
        resume_filename=(
            resume_row.file_name
            if resume_row
            else (prof.resume_filename or f"{user.name.replace(' ', '_')}_Resume.pdf")
        ),
        has_resume=bool(resume_row or prof.resume_filename),
        opportunity_id=job.id,
        company=job.company_name,
        role=job.title,
        job_type=job.job_type,
        work_mode=job.work_mode or "On-site",
        location=job.location,
        salary_package=job.salary_package,
        deadline=job.deadline,
        description=job.description,
        allowed_statuses=allowed,
        history=history_out,
    )


def review_application(
    db: Session,
    coordinator: User,
    application_id: int,
    payload: CoordinatorReviewRequest,
) -> CoordinatorApplicationDetailOut:
    app = get_scoped_application_or_404(db, coordinator.id, application_id)
    target_status = "Selected" if payload.status == "Offer" else payload.status
    previous_status = app.status

    if target_status != previous_status:
        allowed = ALLOWED_TRANSITIONS.get(previous_status, [])
        if target_status not in allowed and payload.status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"An application in {previous_status} cannot move to {payload.status}.",
            )

    app.status = target_status
    db.add(
        ApplicationStatusHistory(
            application_id=app.id,
            status=target_status,
            remarks=payload.remarks,
            changed_by=coordinator.id,
        )
    )

    if target_status == "Selected":
        app.student.placement_status = "Placed"
        app.student.placed_company = app.job.company_name
        app.student.placed_month = datetime.now(timezone.utc).strftime("%b")
    elif previous_status == "Selected" and target_status != "Selected":
        other_selected = db.scalar(
            select(Application)
            .where(
                Application.student_id == app.student_id,
                Application.id != app.id,
                Application.status == "Selected",
            )
            .options(joinedload(Application.job))
        )
        if other_selected:
            app.student.placement_status = "Placed"
            app.student.placed_company = other_selected.job.company_name
        else:
            app.student.placement_status = "Not Placed"
            app.student.placed_company = None
            app.student.placed_month = None

    # Notify student of status update
    db.add(
        Notification(
            user_id=app.student.user_id,
            title=f"Application status updated to {payload.status}",
            message=f"Coordinator updated your {app.job.title} ({app.job.company_name}) application: {payload.remarks}",
            category="Application Updates",
            action_label="View Application",
            action_target=f"student-application-details.html?applicationId={app.application_code}",
            is_read=False,
        )
    )
    record_audit_log(
        db,
        actor_id=coordinator.id,
        action="COORDINATOR_REVIEW_APPLICATION",
        entity_type="application",
        entity_id=app.id,
        details=f"{app.application_code}: {previous_status} -> {target_status} ({payload.remarks})",
    )
    db.commit()
    return get_application_detail(db, coordinator, application_id)


def get_dashboard(db: Session, coordinator: User) -> CoordinatorDashboardResponse:
    opps = list_assigned_opportunities(db, coordinator)
    apps = list_applications(db, coordinator)
    pending_reviews = [a for a in apps if a.status in ("Applied", "Under Review")]

    today = date.today()
    opp_ids = {o.id for o in opps}
    interviews = (
        db.scalars(
            select(CoordinatorInterview)
            .join(Application, CoordinatorInterview.application_id == Application.id)
            .where(
                CoordinatorInterview.coordinator_id == coordinator.id,
                Application.job_id.in_(opp_ids) if opp_ids else False,
                CoordinatorInterview.interview_status.in_(["Scheduled", "Rescheduled"]),
                CoordinatorInterview.interview_date >= today,
            )
            .order_by(CoordinatorInterview.interview_date.asc(), CoordinatorInterview.interview_time.asc())
        ).all()
        if opp_ids
        else []
    )
    interview_outs: list[CoordinatorInterviewOut] = []
    for iv in interviews[:5]:
        app = get_scoped_application_or_404(db, coordinator.id, iv.application_id)
        interview_outs.append(to_interview_out(iv, app))

    notifs = db.scalars(
        select(Notification)
        .where(Notification.user_id == coordinator.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(6)
    ).all()
    unread_count = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == coordinator.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )

    recent_notifs = [
        CoordinatorNotificationOut(
            id=n.id,
            notification_id=f"CN-{n.id}",
            notification_type=n.category,
            title=n.title,
            message=n.message,
            related_record_type=(
                "application" if "/applications/" in (n.action_target or "")
                else "interview" if "/interviews/" in (n.action_target or "")
                else "support" if "/support/" in (n.action_target or "")
                else "opportunity"
            ),
            related_record_id=(n.action_target or "").split("/")[-1] if n.action_target else "",
            related_record_label=n.action_label or n.category,
            is_read=n.is_read,
            created_at=n.created_at,
        )
        for n in notifs
    ]

    return CoordinatorDashboardResponse(
        profile=coordinator_summary(coordinator),
        kpis=CoordinatorDashboardKPIs(
            assigned_opportunities=len(opps),
            total_applications=len(apps),
            pending_reviews=len(pending_reviews),
            upcoming_interviews=len(interviews),
        ),
        opportunities=opps[:6],
        applications_requiring_attention=pending_reviews[:6],
        upcoming_interviews=interview_outs,
        recent_activity=recent_notifs,
        unread_notifications=unread_count,
    )


def get_coordinator_analytics(db: Session, coordinator: User) -> CoordinatorAnalyticsOut:
    """Compute assignment-scoped review conversion and interview completion analytics."""
    from collections import Counter
    from app.models.coordinator_assets import SupportTicket

    opps = list_assigned_opportunities(db, coordinator)
    apps = list_applications(db, coordinator)
    opp_ids = {o.id for o in opps}

    status_counts = Counter(a.status for a in apps)
    progressed = sum(
        status_counts.get(stage, 0)
        for stage in ("Shortlisted", "Assessment", "Interview", "Selected", "Offer")
    )
    shortlist_rate = round((progressed / len(apps)) * 100, 1) if apps else 0.0

    interviews = (
        db.scalars(
            select(CoordinatorInterview)
            .join(Application, CoordinatorInterview.application_id == Application.id)
            .where(
                CoordinatorInterview.coordinator_id == coordinator.id,
                Application.job_id.in_(opp_ids) if opp_ids else False,
            )
        ).all()
        if opp_ids
        else []
    )
    completed_iv = sum(1 for iv in interviews if iv.interview_status == "Completed")
    iv_completion = round((completed_iv / len(interviews)) * 100, 1) if interviews else 0.0

    open_tickets = int(
        db.scalar(
            select(func.count(SupportTicket.id)).where(
                SupportTicket.assigned_coordinator_id == coordinator.id,
                SupportTicket.status.notin_(["Resolved", "Closed"]),
            )
        )
        or 0
    )

    opp_counter = Counter(f"{a.company} — {a.role}" for a in apps)
    return CoordinatorAnalyticsOut(
        assigned_opportunities=len(opps),
        total_applications=len(apps),
        shortlist_rate_pct=shortlist_rate,
        interview_completion_pct=iv_completion,
        open_support_tickets=open_tickets,
        status_breakdown=[
            StatusBreakdownItem(label=label, count=count)
            for label, count in sorted(status_counts.items())
        ],
        opportunity_breakdown=[
            StatusBreakdownItem(label=label, count=count)
            for label, count in opp_counter.most_common(10)
        ],
    )


def export_assigned_applications_csv(
    db: Session,
    coordinator: User,
    status_filter: str = "All",
    search: str = "",
) -> tuple[str, str]:
    """Export coordinator-scoped applications to CSV without exposing unassigned drives."""
    import csv
    import io

    rows = list_applications(db, coordinator, status_filter=status_filter, search=search)
    buf = io.StringIO()
    buf.write("\ufeff")
    writer = csv.writer(buf)
    writer.writerow(
        ["ID", "Application Code", "Student Code", "Student Name", "Course", "Company", "Role", "Status", "Applied At"]
    )
    for item in rows:
        writer.writerow(
            [
                item.id,
                item.application_code,
                item.student_code,
                item.student_name,
                item.course,
                item.company,
                item.role,
                item.status,
                item.applied_at.strftime("%Y-%m-%d"),
            ]
        )
    return buf.getvalue(), "coordinator_applications_export.csv"
