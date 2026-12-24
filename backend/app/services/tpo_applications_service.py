import math

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.application import Application, ApplicationStatusHistory
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.application import (
    ApplicationDetailOut,
    ApplicationListResponse,
    ApplicationRowOut,
    ApplicationStats,
    ApplicationStatusUpdateRequest,
    BulkApplicationStatusRequest,
    BulkApplicationStatusResponse,
    StatusHistoryOut,
)
from app.services.audit_service import record_audit_log


def _to_row(app: Application) -> ApplicationRowOut:
    return ApplicationRowOut(
        id=app.id,
        application_code=app.application_code,
        student_id=app.student_id,
        student_code=app.student.student_code,
        student_name=app.student.user.name,
        course=app.student.course,
        company_name=app.job.company_name,
        job_id=app.job_id,
        job_title=app.job.title,
        applied_at=app.applied_at,
        status=app.status,
    )


def list_applications(
    db: Session,
    search: str = "",
    opportunity_id: int | None = None,
    status_filter: str = "All",
    course: str = "All",
    sort_by: str = "newest",
    page: int = 1,
    page_size: int = 5,
) -> ApplicationListResponse:
    """List student applications with KPI summary, filters, sorting, and pagination."""
    all_apps = db.scalars(
        select(Application).options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
    ).all()

    stats = ApplicationStats(
        total=len(all_apps),
        applied=sum(1 for a in all_apps if a.status == "Applied"),
        shortlisted=sum(1 for a in all_apps if a.status == "Shortlisted"),
        selected=sum(1 for a in all_apps if a.status in ("Selected", "Offer Accepted")),
    )

    stmt = (
        select(Application)
        .join(Application.student)
        .join(StudentProfile.user)
        .join(Application.job)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
    )
    if search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(term),
                User.email.ilike(term),
                StudentProfile.student_code.ilike(term),
                Application.application_code.ilike(term),
                JobOpportunity.company_name.ilike(term),
                JobOpportunity.title.ilike(term),
            )
        )
    if opportunity_id is not None:
        stmt = stmt.where(Application.job_id == opportunity_id)
    if status_filter == "Pending Review":
        stmt = stmt.where(Application.status.in_(["Applied", "Under Review"]))
    elif status_filter and status_filter != "All":
        stmt = stmt.where(Application.status == status_filter)
    if course and course != "All":
        stmt = stmt.where(StudentProfile.course == course)

    if sort_by == "oldest":
        stmt = stmt.order_by(Application.applied_at.asc(), Application.id.asc())
    elif sort_by == "student_asc":
        stmt = stmt.order_by(User.name.asc())
    else:
        stmt = stmt.order_by(Application.applied_at.desc(), Application.id.desc())

    filtered = db.scalars(stmt).unique().all()
    total = len(filtered)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = filtered[start : start + page_size]

    return ApplicationListResponse(
        stats=stats,
        items=[_to_row(app) for app in page_items],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def sync_student_offer_state(
    db: Session,
    application_id: int,
    student: StudentProfile,
    job: JobOpportunity,
    previous_status: str,
    new_status: str,
    month_label: str,
) -> None:
    """Keep placement_status and is_eligible aligned across Selected, Offer Accepted, and Offer Declined."""
    if new_status == "Offer Accepted":
        student.placement_status = "Placed"
        student.placed_company = job.company_name
        student.placed_month = month_label
        student.is_eligible = False
        return

    if new_status == "Selected":
        student.placement_status = "Placed"
        student.placed_company = job.company_name
        student.placed_month = month_label
        if previous_status == "Offer Accepted":
            other_accepted = db.scalar(
                select(Application.id).where(
                    Application.student_id == student.id,
                    Application.id != application_id,
                    Application.status == "Offer Accepted",
                )
            )
            if other_accepted is None and (student.backlogs or 0) == 0:
                student.is_eligible = True
        return

    if previous_status in ("Selected", "Offer Accepted") or new_status == "Offer Declined":
        other_offers = db.scalars(
            select(Application)
            .where(
                Application.student_id == student.id,
                Application.id != application_id,
                Application.status.in_(["Offer Accepted", "Selected"]),
            )
            .options(joinedload(Application.job))
            .order_by(Application.id.desc())
        ).all()
        accepted_app = next((a for a in other_offers if a.status == "Offer Accepted"), None)
        if accepted_app is not None:
            student.placement_status = "Placed"
            student.placed_company = accepted_app.job.company_name
            student.placed_month = accepted_app.applied_at.strftime("%b")
            student.is_eligible = False
            return

        selected_app = next((a for a in other_offers if a.status == "Selected"), None)
        if selected_app is not None:
            student.placement_status = "Placed"
            student.placed_company = selected_app.job.company_name
            student.placed_month = selected_app.applied_at.strftime("%b")
        else:
            student.placement_status = "Not Placed"
            student.placed_company = None
            student.placed_month = None

        if (previous_status == "Offer Accepted" or new_status == "Offer Declined") and (student.backlogs or 0) == 0:
            student.is_eligible = True


def get_application_detail(db: Session, application_id: int) -> ApplicationDetailOut:
    app = db.scalar(
        select(Application)
        .where(Application.id == application_id)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
            joinedload(Application.history),
        )
    )
    if app is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application record not found.",
        )

    prof = app.student
    user = prof.user
    job = app.job
    return ApplicationDetailOut(
        id=app.id,
        application_code=app.application_code,
        status=app.status,
        applied_at=app.applied_at,
        student_id=prof.id,
        student_code=prof.student_code,
        student_name=user.name,
        course=prof.course,
        email=user.email,
        contact_number=user.contact_number,
        company_name=job.company_name,
        job_id=job.id,
        job_title=job.title,
        job_type=job.job_type,
        location=job.location,
        salary_package=job.salary_package,
        deadline=job.deadline,
        tenth_school=prof.tenth_school,
        tenth_pct=prof.tenth_pct,
        twelfth_college=prof.twelfth_college,
        twelfth_pct=prof.twelfth_pct,
        grad_college=prof.grad_college,
        grad_pct=prof.grad_pct,
        current_semester=prof.current_semester,
        backlogs=prof.backlogs,
        skills=list(prof.skills or []),
        resume_filename=prof.resume_filename or f"{user.name.replace(' ', '_')}_Resume.pdf",
        history=[StatusHistoryOut.model_validate(h) for h in app.history],
    )


def update_application_status(
    db: Session,
    application_id: int,
    payload: ApplicationStatusUpdateRequest,
    actor: User,
) -> ApplicationDetailOut:
    """Update status, append ApplicationStatusHistory, sync placement status, and log audit."""
    app = db.scalar(
        select(Application)
        .where(Application.id == application_id)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
    )
    if app is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application record not found.",
        )

    previous_status = app.status
    app.status = payload.status
    remark_text = payload.remarks.strip() or f"Status updated from {previous_status} to {payload.status}."

    db.add(
        ApplicationStatusHistory(
            application_id=app.id,
            status=payload.status,
            remarks=remark_text,
            changed_by=actor.id,
        )
    )

    sync_student_offer_state(
        db=db,
        application_id=app.id,
        student=app.student,
        job=app.job,
        previous_status=previous_status,
        new_status=payload.status,
        month_label=app.applied_at.strftime("%b"),
    )

    # Notify TPO feed & student
    db.add(
        Notification(
            user_id=actor.id,
            title="Application Status Updated",
            message=(
                f"{app.student.user.name}'s application for {app.job.title} at "
                f"{app.job.company_name} has been updated to {payload.status}."
            ),
            category="Application Updates",
            action_label="View Application",
            action_target=f"/tpo/applications/{app.id}",
            is_read=False,
        )
    )
    db.add(
        Notification(
            user_id=app.student.user_id,
            title="Application status updated",
            message=f"Your application for {app.job.title} at {app.job.company_name} is now {payload.status}.",
            category="Application Updates",
            action_label="View Application",
            action_target=f"student-application-details.html?applicationId={app.application_code}",
            is_read=False,
        )
    )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="UPDATE_APPLICATION_STATUS",
        entity_type="application",
        entity_id=app.id,
        details=f"{app.application_code}: {previous_status} -> {payload.status} ({remark_text})",
    )
    db.commit()
    return get_application_detail(db, application_id)


def build_resume_pdf_bytes(detail: ApplicationDetailOut) -> bytes:
    """Generate a lightweight valid PDF summary document for viewing/downloading resume."""
    lines = [
        f"PlaceTrack Resume Preview - {detail.student_name}",
        f"Student ID: {detail.student_code} | Course: {detail.course} ({detail.current_semester})",
        f"Email: {detail.email} | Contact: {detail.contact_number}",
        f"Academics: 10th {detail.tenth_pct}% | 12th {detail.twelfth_pct}% | Graduation {detail.grad_pct}%",
        f"Skills: {', '.join(detail.skills) if detail.skills else 'N/A'}",
        f"Applied Role: {detail.job_title} at {detail.company_name}",
    ]
    escaped_ops = []
    y = 740
    for idx, line in enumerate(lines):
        safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        size = 16 if idx == 0 else 11
        escaped_ops.append(f"BT /F1 {size} Tf 50 {y} Td ({safe}) Tj ET")
        y -= 24
    stream_body = "\n".join(escaped_ops).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_body)} >>\nstream\n".encode("ascii")
        + stream_body
        + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]
    header = b"%PDF-1.4\n"
    offsets = []
    body = bytearray(header)
    for obj in objects:
        offsets.append(len(body))
        body.extend(obj)
    xref_pos = len(body)
    xref = [f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii")]
    for off in offsets:
        xref.append(f"{off:010d} 00000 n \n".encode("ascii"))
    trailer = (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n"
    ).encode("ascii")
    return bytes(body) + b"".join(xref) + trailer


def bulk_update_application_status(
    db: Session,
    payload: BulkApplicationStatusRequest,
    actor: User,
) -> BulkApplicationStatusResponse:
    """Apply a target stage update across multiple selected applications in one transaction."""
    unique_ids = list(dict.fromkeys(payload.application_ids))
    apps = db.scalars(
        select(Application)
        .where(Application.id.in_(unique_ids))
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
    ).all()
    app_map = {a.id: a for a in apps}
    updated_ids: list[int] = []
    skipped_count = 0

    for app_id in unique_ids:
        app = app_map.get(app_id)
        if app is None or app.status == payload.status:
            skipped_count += 1
            continue
        prev = app.status
        app.status = payload.status
        note = payload.remarks.strip() or f"Bulk update from {prev} to {payload.status}."
        db.add(
            ApplicationStatusHistory(
                application_id=app.id,
                status=payload.status,
                remarks=note,
                changed_by=actor.id,
            )
        )
        sync_student_offer_state(
            db=db,
            application_id=app.id,
            student=app.student,
            job=app.job,
            previous_status=prev,
            new_status=payload.status,
            month_label=app.applied_at.strftime("%b"),
        )
        db.add(
            Notification(
                user_id=app.student.user_id,
                title="Application status updated",
                message=f"Your application for {app.job.title} at {app.job.company_name} is now {payload.status}.",
                category="Application Updates",
                action_label="View Application",
                action_target=f"student-application-details.html?applicationId={app.application_code}",
                is_read=False,
            )
        )
        updated_ids.append(app.id)

    if updated_ids:
        record_audit_log(
            db,
            actor_id=actor.id,
            action="BULK_UPDATE_APPLICATION_STATUS",
            entity_type="application",
            entity_id=None,
            details=f"Updated {len(updated_ids)} application(s) to {payload.status}.",
        )
    db.commit()
    return BulkApplicationStatusResponse(
        requested_count=len(unique_ids),
        updated_count=len(updated_ids),
        skipped_count=skipped_count,
        updated_ids=updated_ids,
    )


def export_applications_csv(
    db: Session,
    search: str = "",
    opportunity_id: int | None = None,
    status_filter: str = "All",
    course: str = "All",
) -> tuple[str, str]:
    """Export filtered student applications into a CSV attachment."""
    import csv
    import io

    res = list_applications(
        db=db,
        search=search,
        opportunity_id=opportunity_id,
        status_filter=status_filter,
        course=course,
        sort_by="newest",
        page=1,
        page_size=5000,
    )
    buf = io.StringIO()
    buf.write("\ufeff")
    writer = csv.writer(buf)
    writer.writerow(
        ["Application Code", "Student Code", "Student Name", "Course", "Company", "Role", "Status", "Applied Date"]
    )
    for row in res.items:
        writer.writerow(
            [
                row.application_code,
                row.student_code,
                row.student_name,
                row.course,
                row.company_name,
                row.job_title,
                row.status,
                row.applied_at.strftime("%Y-%m-%d"),
            ]
        )
    return buf.getvalue(), "tpo_applications_export.csv"
