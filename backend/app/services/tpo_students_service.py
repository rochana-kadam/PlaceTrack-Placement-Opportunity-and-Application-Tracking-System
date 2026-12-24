import math

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_password
from app.models.application import Application
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.application import ApplicationRowOut
from app.schemas.student import (
    StudentCreate,
    StudentListResponse,
    StudentOut,
    StudentStats,
    StudentUpdate,
)
from app.services.audit_service import record_audit_log


def _to_student_out(prof: StudentProfile) -> StudentOut:
    return StudentOut(
        id=prof.id,
        student_code=prof.student_code,
        name=prof.user.name,
        email=prof.user.email,
        contact_number=prof.user.contact_number,
        course=prof.course,
        academic_year=prof.academic_year,
        current_semester=prof.current_semester,
        tenth_school=prof.tenth_school,
        tenth_pct=prof.tenth_pct,
        twelfth_college=prof.twelfth_college,
        twelfth_pct=prof.twelfth_pct,
        grad_college=prof.grad_college,
        grad_pct=prof.grad_pct,
        backlogs=prof.backlogs,
        skills=list(prof.skills or []),
        resume_filename=prof.resume_filename,
        is_eligible=prof.is_eligible,
        placement_status=prof.placement_status,
        placed_company=prof.placed_company,
        placed_month=prof.placed_month,
        created_at=prof.created_at,
    )


def list_students(
    db: Session,
    search: str = "",
    course: str = "All",
    academic_year: str = "All Years",
    placement_status: str = "All",
    eligibility: str = "All",
    sort_by: str = "recent",
    page: int = 1,
    page_size: int = 3,
) -> StudentListResponse:
    """List students with KPI totals, multi-facet filters, sorting, and pagination."""
    all_profiles = db.scalars(
        select(StudentProfile).options(joinedload(StudentProfile.user))
    ).all()

    stats = StudentStats(
        total=len(all_profiles),
        eligible=sum(1 for p in all_profiles if p.is_eligible),
        placed=sum(1 for p in all_profiles if p.placement_status == "Placed"),
        not_placed=sum(1 for p in all_profiles if p.placement_status != "Placed"),
    )

    stmt = (
        select(StudentProfile)
        .join(StudentProfile.user)
        .options(joinedload(StudentProfile.user))
    )
    if search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(term),
                User.email.ilike(term),
                StudentProfile.student_code.ilike(term),
            )
        )
    if course and course != "All":
        stmt = stmt.where(StudentProfile.course == course)
    if academic_year and academic_year != "All Years":
        stmt = stmt.where(StudentProfile.academic_year == academic_year)
    if placement_status and placement_status != "All":
        stmt = stmt.where(StudentProfile.placement_status == placement_status)
    if eligibility == "Eligible":
        stmt = stmt.where(StudentProfile.is_eligible.is_(True))
    elif eligibility == "Not Eligible":
        stmt = stmt.where(StudentProfile.is_eligible.is_(False))

    if sort_by == "name_asc":
        stmt = stmt.order_by(User.name.asc())
    elif sort_by == "grad_desc":
        stmt = stmt.order_by(StudentProfile.grad_pct.desc())
    else:
        stmt = stmt.order_by(StudentProfile.id.asc())

    filtered = db.scalars(stmt).unique().all()
    total = len(filtered)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = filtered[start : start + page_size]

    return StudentListResponse(
        stats=stats,
        courses=sorted({p.course for p in all_profiles if p.course}),
        academic_years=sorted({p.academic_year for p in all_profiles if p.academic_year}, reverse=True),
        items=[_to_student_out(p) for p in page_items],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_student_detail(db: Session, student_id: int) -> StudentOut:
    prof = db.scalar(
        select(StudentProfile)
        .where(StudentProfile.id == student_id)
        .options(joinedload(StudentProfile.user))
    )
    if prof is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found.",
        )
    return _to_student_out(prof)


def create_student(db: Session, payload: StudentCreate, actor: User) -> StudentOut:
    """Register a new student profile from the TPO student management screen."""
    email_norm = payload.email.strip().lower()
    code_norm = payload.student_code.strip().upper()

    if db.scalar(select(User).where(func.lower(User.email) == email_norm)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email address already exists.",
        )
    if db.scalar(select(StudentProfile).where(StudentProfile.student_code == code_norm)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student with this Student ID already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        role="student",
        contact_number=payload.contact_number.strip(),
        institution=actor.institution,
    )
    db.add(user)
    db.flush()

    profile = StudentProfile(
        user_id=user.id,
        student_code=code_norm,
        course=payload.course.strip(),
        academic_year=payload.academic_year.strip(),
        current_semester=payload.current_semester.strip(),
        tenth_school=payload.tenth_school.strip(),
        tenth_pct=payload.tenth_pct,
        twelfth_college=payload.twelfth_college.strip(),
        twelfth_pct=payload.twelfth_pct,
        grad_college=payload.grad_college.strip(),
        grad_pct=payload.grad_pct,
        backlogs=payload.backlogs,
        skills=payload.skills,
        resume_filename=f"{user.name.replace(' ', '_')}_Resume.pdf",
        is_eligible=payload.is_eligible,
        placement_status=payload.placement_status,
    )
    db.add(profile)
    db.flush()

    record_audit_log(
        db,
        actor_id=actor.id,
        action="CREATE_STUDENT",
        entity_type="student_profile",
        entity_id=profile.id,
        details=f"Registered student {user.name} ({code_norm})",
    )
    db.commit()
    return get_student_detail(db, profile.id)


def update_student(
    db: Session, student_id: int, payload: StudentUpdate, actor: User
) -> StudentOut:
    """Update student profile details, eligibility status, or placement outcome."""
    prof = db.scalar(
        select(StudentProfile)
        .where(StudentProfile.id == student_id)
        .options(joinedload(StudentProfile.user))
    )
    if prof is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found.",
        )

    prev_eligible = prof.is_eligible
    if payload.name is not None:
        prof.user.name = payload.name.strip()
    if payload.contact_number is not None:
        prof.user.contact_number = payload.contact_number.strip()
    if payload.course is not None:
        prof.course = payload.course.strip()
    if payload.academic_year is not None:
        prof.academic_year = payload.academic_year.strip()
    if payload.current_semester is not None:
        prof.current_semester = payload.current_semester.strip()
    if payload.tenth_pct is not None:
        prof.tenth_pct = payload.tenth_pct
    if payload.twelfth_pct is not None:
        prof.twelfth_pct = payload.twelfth_pct
    if payload.grad_pct is not None:
        prof.grad_pct = payload.grad_pct
    if payload.backlogs is not None:
        prof.backlogs = payload.backlogs
    if payload.skills is not None:
        prof.skills = payload.skills
    if payload.is_eligible is not None:
        prof.is_eligible = payload.is_eligible
    if payload.placement_status is not None:
        prof.placement_status = payload.placement_status
        if payload.placement_status != "Placed":
            prof.placed_company = None
            prof.placed_month = None
    if payload.placed_company is not None and prof.placement_status == "Placed":
        prof.placed_company = payload.placed_company.strip() or None
    if payload.placed_month is not None and prof.placement_status == "Placed":
        prof.placed_month = payload.placed_month.strip() or None

    if payload.is_eligible is not None and payload.is_eligible != prev_eligible:
        state_word = "Eligible" if prof.is_eligible else "Restricted"
        db.add(
            Notification(
                user_id=actor.id,
                title="Student Eligibility Updated",
                message=f"{prof.user.name} ({prof.student_code}) marked as {state_word}.",
                category="Coordinator Updates",
                action_label="Review Student",
                action_target=f"/tpo/students?search={prof.student_code}",
                is_read=False,
            )
        )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="UPDATE_STUDENT",
        entity_type="student_profile",
        entity_id=prof.id,
        details=f"Updated student {prof.user.name} ({prof.student_code}) — status: {prof.placement_status}, eligible: {prof.is_eligible}",
    )
    db.commit()
    return get_student_detail(db, prof.id)


def list_student_applications(db: Session, student_id: int) -> list[ApplicationRowOut]:
    """List all applications submitted by a specific student."""
    prof = db.get(StudentProfile, student_id)
    if prof is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found.",
        )

    apps = db.scalars(
        select(Application)
        .where(Application.student_id == student_id)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
        .order_by(Application.applied_at.desc())
    ).all()

    return [
        ApplicationRowOut(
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
        for app in apps
    ]


def export_students_csv(
    db: Session,
    search: str = "",
    course: str = "All",
    academic_year: str = "All Years",
    placement_status: str = "All",
    eligibility: str = "All",
) -> tuple[str, str]:
    """Export filtered student profiles and academic metrics as a downloadable CSV."""
    import csv
    import io

    result = list_students(
        db=db,
        search=search,
        course=course,
        academic_year=academic_year,
        placement_status=placement_status,
        eligibility=eligibility,
        sort_by="name_asc",
        page=1,
        page_size=5000,
    )
    buf = io.StringIO()
    buf.write("\ufeff")
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Student Code",
            "Name",
            "Email",
            "Course",
            "Academic Year",
            "Semester",
            "10th %",
            "12th %",
            "Grad %",
            "Backlogs",
            "Eligible",
            "Placement Status",
            "Placed Company",
        ]
    )
    for item in result.items:
        writer.writerow(
            [
                item.student_code,
                item.name,
                item.email,
                item.course,
                item.academic_year,
                item.current_semester,
                item.tenth_pct,
                item.twelfth_pct,
                item.grad_pct,
                item.backlogs,
                "Yes" if item.is_eligible else "No",
                item.placement_status,
                item.placed_company or "",
            ]
        )
    return buf.getvalue(), "tpo_students_export.csv"


def recalculate_all_student_eligibility(db: Session, actor: User) -> dict[str, int]:
    """Recompute student is_eligible flags from active backlog counts and accepted offer locks."""
    accepted_student_ids = set(
        db.scalars(
            select(Application.student_id).where(Application.status == "Offer Accepted")
        ).all()
    )
    profiles = db.scalars(select(StudentProfile).options(joinedload(StudentProfile.user))).all()
    updated = 0
    eligible_count = 0
    for prof in profiles:
        expected = (prof.backlogs == 0) and (prof.id not in accepted_student_ids)
        if prof.is_eligible != expected:
            prof.is_eligible = expected
            updated += 1
        if expected:
            eligible_count += 1
    if updated > 0:
        record_audit_log(
            db,
            actor_id=actor.id,
            action="RECALCULATE_ELIGIBILITY",
            entity_type="student_profile",
            entity_id=None,
            details=f"Evaluated {len(profiles)} students; updated {updated} eligibility flag(s).",
        )
    db.commit()
    return {
        "evaluated_students": len(profiles),
        "eligible_count": eligible_count,
        "ineligible_count": len(profiles) - eligible_count,
        "updated_count": updated,
    }
