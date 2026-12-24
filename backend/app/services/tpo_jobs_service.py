import math

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.company import Company
from app.models.coordinator_assets import CoordinatorOpportunityAssignment
from app.models.drive import CampusDrive
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.opportunity import (
    CompanyCreate,
    CompanyOut,
    CompanyUpdate,
    CoordinatorSummaryOut,
    DriveCreate,
    DriveOut,
    DriveUpdate,
    OpportunityCreate,
    OpportunityListResponse,
    OpportunityOut,
    OpportunityStats,
    OpportunityUpdate,
)
from app.schemas.student import StudentOut
from app.services.audit_service import record_audit_log

ACTIVE_APPLICATION_EXCLUDED_STATUSES = {"Rejected", "Withdrawn"}


def _get_or_create_company(db: Session, company_name: str) -> Company:
    cleaned = company_name.strip()
    existing = db.scalar(
        select(Company).where(func.lower(Company.name) == cleaned.lower())
    )
    if existing is not None:
        return existing
    company = Company(name=cleaned)
    db.add(company)
    db.flush()
    return company


def _is_student_eligible(prof: StudentProfile, job: JobOpportunity) -> bool:
    """Evaluate whether a student profile satisfies an opportunity's eligibility rules."""
    if not prof.is_eligible or prof.backlogs > 0:
        return False
    allowed_courses = set(job.eligible_courses or [])
    if allowed_courses and prof.course not in allowed_courses:
        return False
    if job.min_10th_pct is not None and prof.tenth_pct < job.min_10th_pct:
        return False
    if job.min_12th_pct is not None and prof.twelfth_pct < job.min_12th_pct:
        return False
    if job.min_grad_pct is not None and prof.grad_pct < job.min_grad_pct:
        return False
    return True


def _count_eligible_students(profiles: list[StudentProfile], job: JobOpportunity) -> int:
    return sum(1 for prof in profiles if _is_student_eligible(prof, job))


def _to_opportunity_out(
    job: JobOpportunity,
    applicant_count: int,
    eligible_count: int = 0,
    assigned_coordinator_ids: list[int] | None = None,
) -> OpportunityOut:
    return OpportunityOut(
        id=job.id,
        company_id=job.company_id,
        company_name=job.company_name,
        title=job.title,
        description=job.description,
        job_type=job.job_type,
        work_mode=job.work_mode or "On-site",
        location=job.location,
        salary_package=job.salary_package,
        deadline=job.deadline,
        external_link=job.external_link,
        instructions=job.instructions,
        status=job.status,
        min_10th_pct=job.min_10th_pct,
        min_12th_pct=job.min_12th_pct,
        min_grad_pct=job.min_grad_pct,
        eligible_courses=list(job.eligible_courses or []),
        required_skills=list(job.required_skills or []),
        additional_requirements=job.additional_requirements,
        is_verified=job.is_verified,
        applicant_count=applicant_count,
        eligible_count=eligible_count,
        assigned_coordinator_ids=list(assigned_coordinator_ids or []),
        created_at=job.created_at,
    )


def _assigned_coordinators_map(db: Session, opportunity_ids: list[int]) -> dict[int, list[int]]:
    if not opportunity_ids:
        return {}
    rows = db.execute(
        select(
            CoordinatorOpportunityAssignment.opportunity_id,
            CoordinatorOpportunityAssignment.coordinator_id,
        )
        .where(CoordinatorOpportunityAssignment.opportunity_id.in_(opportunity_ids))
        .order_by(CoordinatorOpportunityAssignment.coordinator_id.asc())
    ).all()
    mapping: dict[int, list[int]] = {}
    for opp_id, coord_id in rows:
        mapping.setdefault(opp_id, []).append(coord_id)
    return mapping


def list_opportunities(
    db: Session,
    search: str = "",
    status_filter: str = "All",
    job_type: str = "All",
    work_mode: str = "All",
    sort_by: str = "newest",
    page: int = 1,
    page_size: int = 5,
) -> OpportunityListResponse:
    """Return filtered, sorted, paginated opportunities alongside summary KPI counts."""
    all_jobs = db.scalars(select(JobOpportunity)).all()
    stats = OpportunityStats(
        total=len(all_jobs),
        active=sum(1 for j in all_jobs if j.status == "Active"),
        draft=sum(1 for j in all_jobs if j.status == "Draft"),
        closed=sum(1 for j in all_jobs if j.status == "Closed"),
    )

    stmt = select(JobOpportunity)
    if search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                JobOpportunity.company_name.ilike(term),
                JobOpportunity.title.ilike(term),
                JobOpportunity.location.ilike(term),
            )
        )
    if status_filter and status_filter != "All":
        stmt = stmt.where(JobOpportunity.status == status_filter)
    if job_type and job_type != "All":
        stmt = stmt.where(JobOpportunity.job_type == job_type)
    if work_mode and work_mode != "All":
        stmt = stmt.where(JobOpportunity.work_mode == work_mode)

    if sort_by in ("deadline_asc", "deadline"):
        stmt = stmt.order_by(JobOpportunity.deadline.asc())
    elif sort_by in ("company_asc", "company"):
        stmt = stmt.order_by(JobOpportunity.company_name.asc())
    elif sort_by == "oldest":
        stmt = stmt.order_by(JobOpportunity.created_at.asc(), JobOpportunity.id.asc())
    else:
        stmt = stmt.order_by(JobOpportunity.created_at.desc(), JobOpportunity.id.desc())

    filtered = db.scalars(stmt).all()
    total = len(filtered)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = filtered[start : start + page_size]

    counts_map = dict(
        db.execute(
            select(Application.job_id, func.count(Application.id)).group_by(Application.job_id)
        ).all()
    )
    assign_map = _assigned_coordinators_map(db, [j.id for j in page_items])
    all_profiles = db.scalars(select(StudentProfile)).all()

    return OpportunityListResponse(
        stats=stats,
        items=[
            _to_opportunity_out(
                job,
                counts_map.get(job.id, 0),
                _count_eligible_students(all_profiles, job),
                assign_map.get(job.id, []),
            )
            for job in page_items
        ],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_opportunity_or_404(db: Session, opportunity_id: int) -> JobOpportunity:
    job = db.get(JobOpportunity, opportunity_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Placement opportunity not found.",
        )
    return job


def get_opportunity_detail(db: Session, opportunity_id: int) -> OpportunityOut:
    job = get_opportunity_or_404(db, opportunity_id)
    count = db.scalar(
        select(func.count(Application.id)).where(Application.job_id == job.id)
    ) or 0
    profiles = db.scalars(select(StudentProfile)).all()
    assign_map = _assigned_coordinators_map(db, [job.id])
    return _to_opportunity_out(
        job,
        count,
        _count_eligible_students(profiles, job),
        assign_map.get(job.id, []),
    )


def list_coordinators(db: Session) -> list[CoordinatorSummaryOut]:
    """Return active placement coordinator accounts available for assignment."""
    coordinators = db.scalars(
        select(User)
        .where(User.role == "coordinator", User.is_active.is_(True))
        .order_by(User.name.asc(), User.id.asc())
    ).all()
    return [
        CoordinatorSummaryOut(
            id=u.id,
            name=u.name,
            email=u.email,
            institution=u.institution,
        )
        for u in coordinators
    ]


def get_opportunity_coordinators(
    db: Session, opportunity_id: int
) -> list[CoordinatorSummaryOut]:
    """Return coordinators currently assigned to an opportunity."""
    get_opportunity_or_404(db, opportunity_id)
    coordinators = db.scalars(
        select(User)
        .join(
            CoordinatorOpportunityAssignment,
            CoordinatorOpportunityAssignment.coordinator_id == User.id,
        )
        .where(CoordinatorOpportunityAssignment.opportunity_id == opportunity_id)
        .order_by(User.name.asc(), User.id.asc())
    ).all()
    return [
        CoordinatorSummaryOut(
            id=u.id,
            name=u.name,
            email=u.email,
            institution=u.institution,
        )
        for u in coordinators
    ]


def assign_opportunity_coordinators(
    db: Session,
    opportunity_id: int,
    coordinator_ids: list[int],
    actor: User,
) -> list[CoordinatorSummaryOut]:
    """Replace the coordinators assigned to an opportunity and notify newly assigned ones."""
    job = get_opportunity_or_404(db, opportunity_id)
    unique_ids = list(dict.fromkeys(coordinator_ids))

    if unique_ids:
        found = db.scalars(
            select(User).where(
                User.id.in_(unique_ids),
                User.role == "coordinator",
                User.is_active.is_(True),
            )
        ).all()
        found_ids = {u.id for u in found}
        invalid_ids = [cid for cid in unique_ids if cid not in found_ids]
        if invalid_ids:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Invalid or inactive coordinator ID(s): {invalid_ids}",
            )
    else:
        found = []

    existing_rows = db.scalars(
        select(CoordinatorOpportunityAssignment).where(
            CoordinatorOpportunityAssignment.opportunity_id == job.id
        )
    ).all()
    existing_ids = {row.coordinator_id for row in existing_rows}
    target_ids = set(unique_ids)

    for row in existing_rows:
        if row.coordinator_id not in target_ids:
            db.delete(row)

    newly_added_ids = [cid for cid in unique_ids if cid not in existing_ids]
    for cid in newly_added_ids:
        db.add(
            CoordinatorOpportunityAssignment(
                coordinator_id=cid,
                opportunity_id=job.id,
                assigned_by=actor.id,
            )
        )
        db.add(
            Notification(
                user_id=cid,
                title=f"Opportunity assigned: {job.title}",
                message=f"{actor.name} assigned {job.company_name} — {job.title} to you.",
                category="assignedOpportunities",
                action_label="View Opportunity",
                action_target=f"/coordinator/opportunities/{job.id}",
                is_read=False,
            )
        )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="ASSIGN_COORDINATORS",
        entity_type="job_opportunity",
        entity_id=job.id,
        details=f"Assigned coordinators {sorted(target_ids)} to {job.title} ({job.company_name})",
    )
    db.commit()
    return get_opportunity_coordinators(db, job.id)


def create_opportunity(db: Session, payload: OpportunityCreate, actor: User) -> OpportunityOut:
    """Create a new placement opportunity, notify on publish, and log audit entry."""
    company = _get_or_create_company(db, payload.company_name)
    job = JobOpportunity(
        company_id=company.id,
        company_name=company.name,
        title=payload.title,
        description=payload.description.strip(),
        job_type=payload.job_type,
        work_mode=payload.work_mode,
        location=payload.location.strip(),
        salary_package=payload.salary_package.strip(),
        deadline=payload.deadline,
        external_link=payload.external_link,
        instructions=payload.instructions.strip(),
        status=payload.status,
        min_10th_pct=payload.min_10th_pct,
        min_12th_pct=payload.min_12th_pct,
        min_grad_pct=payload.min_grad_pct,
        eligible_courses=payload.eligible_courses,
        required_skills=payload.required_skills,
        additional_requirements=payload.additional_requirements.strip(),
        is_verified=True,
        created_by=actor.id,
    )
    db.add(job)
    db.flush()

    if job.status == "Active":
        db.add(
            Notification(
                user_id=actor.id,
                title="Opportunity Successfully Published",
                message=f"{job.title} at {job.company_name} is now visible to eligible students.",
                category="Placement Opportunities",
                action_label="View Opportunity",
                action_target="/tpo/opportunities",
                is_read=False,
            )
        )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="CREATE_OPPORTUNITY",
        entity_type="job_opportunity",
        entity_id=job.id,
        details=f"Created {job.title} at {job.company_name} ({job.status})",
    )
    db.commit()
    db.refresh(job)
    profiles = db.scalars(select(StudentProfile)).all()
    return _to_opportunity_out(job, 0, _count_eligible_students(profiles, job))


def update_opportunity(
    db: Session, opportunity_id: int, payload: OpportunityUpdate, actor: User
) -> OpportunityOut:
    job = get_opportunity_or_404(db, opportunity_id)
    company = _get_or_create_company(db, payload.company_name)

    job.company_id = company.id
    job.company_name = company.name
    job.title = payload.title
    job.description = payload.description.strip()
    job.job_type = payload.job_type
    job.work_mode = payload.work_mode
    job.location = payload.location.strip()
    job.salary_package = payload.salary_package.strip()
    job.deadline = payload.deadline
    job.external_link = payload.external_link
    job.instructions = payload.instructions.strip()
    job.status = payload.status
    job.min_10th_pct = payload.min_10th_pct
    job.min_12th_pct = payload.min_12th_pct
    job.min_grad_pct = payload.min_grad_pct
    job.eligible_courses = payload.eligible_courses
    job.required_skills = payload.required_skills
    job.additional_requirements = payload.additional_requirements.strip()

    record_audit_log(
        db,
        actor_id=actor.id,
        action="UPDATE_OPPORTUNITY",
        entity_type="job_opportunity",
        entity_id=job.id,
        details=f"Updated {job.title} at {job.company_name}",
    )
    db.commit()
    db.refresh(job)
    count = db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id)) or 0
    profiles = db.scalars(select(StudentProfile)).all()
    assign_map = _assigned_coordinators_map(db, [job.id])
    return _to_opportunity_out(
        job, count, _count_eligible_students(profiles, job), assign_map.get(job.id, [])
    )


def change_opportunity_status(
    db: Session, opportunity_id: int, new_status: str, actor: User
) -> OpportunityOut:
    job = get_opportunity_or_404(db, opportunity_id)
    previous = job.status
    job.status = new_status
    record_audit_log(
        db,
        actor_id=actor.id,
        action="CHANGE_OPPORTUNITY_STATUS",
        entity_type="job_opportunity",
        entity_id=job.id,
        details=f"Changed status from {previous} to {new_status}",
    )
    db.commit()
    db.refresh(job)
    count = db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id)) or 0
    profiles = db.scalars(select(StudentProfile)).all()
    assign_map = _assigned_coordinators_map(db, [job.id])
    return _to_opportunity_out(
        job, count, _count_eligible_students(profiles, job), assign_map.get(job.id, [])
    )


def verify_opportunity(
    db: Session, opportunity_id: int, is_verified: bool, actor: User
) -> OpportunityOut:
    """Toggle TPO verification flag on a placement opportunity."""
    job = get_opportunity_or_404(db, opportunity_id)
    job.is_verified = is_verified
    record_audit_log(
        db,
        actor_id=actor.id,
        action="VERIFY_OPPORTUNITY" if is_verified else "UNVERIFY_OPPORTUNITY",
        entity_type="job_opportunity",
        entity_id=job.id,
        details=f"{'Verified' if is_verified else 'Unverified'} {job.title} at {job.company_name}",
    )
    db.commit()
    db.refresh(job)
    count = db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id)) or 0
    profiles = db.scalars(select(StudentProfile)).all()
    assign_map = _assigned_coordinators_map(db, [job.id])
    return _to_opportunity_out(
        job, count, _count_eligible_students(profiles, job), assign_map.get(job.id, [])
    )


def delete_opportunity(db: Session, opportunity_id: int, actor: User) -> None:
    """Block deletion when active applications exist; otherwise delete and log audit."""
    job = get_opportunity_or_404(db, opportunity_id)
    active_count = db.scalar(
        select(func.count(Application.id)).where(
            Application.job_id == job.id,
            Application.status.notin_(ACTIVE_APPLICATION_EXCLUDED_STATUSES),
        )
    ) or 0
    if active_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete '{job.title}' because it has {active_count} active "
                "student application(s). Close the opportunity instead."
            ),
        )

    title = job.title
    company = job.company_name
    db.delete(job)
    record_audit_log(
        db,
        actor_id=actor.id,
        action="DELETE_OPPORTUNITY",
        entity_type="job_opportunity",
        entity_id=opportunity_id,
        details=f"Deleted opportunity {title} ({company})",
    )
    db.commit()


def get_eligible_students_for_opportunity(db: Session, opportunity_id: int) -> list[StudentOut]:
    """Return students matching the opportunity's eligibility criteria."""
    job = get_opportunity_or_404(db, opportunity_id)
    profiles = db.scalars(select(StudentProfile).join(User)).all()
    eligible: list[StudentOut] = []
    for prof in profiles:
        if not _is_student_eligible(prof, job):
            continue
        eligible.append(
            StudentOut(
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
                created_at=prof.created_at,
            )
        )
    return eligible


def list_drives(db: Session) -> list[DriveOut]:
def list_drives(
    db: Session,
    upcoming_only: bool = False,
    activity_type: str = "All",
) -> list[DriveOut]:
    """List scheduled campus placement drives sorted chronologically."""
    from datetime import date

    stmt = select(CampusDrive).order_by(CampusDrive.drive_date.asc())
    if upcoming_only:
        stmt = stmt.where(CampusDrive.drive_date >= date.today())
    if activity_type and activity_type != "All":
        stmt = stmt.where(CampusDrive.activity_type == activity_type)
    drives = db.scalars(stmt).all()
    return [
        DriveOut(
            id=d.id,
            company_id=d.company_id,
            company_name=d.company.name if d.company else None,
            title=d.title,
            drive_date=d.drive_date,
            time_label=d.time_label,
            location=d.location,
            activity_type=d.activity_type,
        )
        for d in drives
    ]


def export_drives_csv(
    db: Session,
    upcoming_only: bool = False,
    activity_type: str = "All",
) -> tuple[str, str]:
    """Export campus placement drives schedule as a downloadable CSV."""
    import csv
    import io

    rows = list_drives(db, upcoming_only=upcoming_only, activity_type=activity_type)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ID", "Company", "Title", "Date", "Time", "Location", "Activity Type"])
    for d in rows:
        writer.writerow(
            [
                d.id,
                d.company_name or "",
                d.title,
                d.drive_date.isoformat(),
                d.time_label,
                d.location,
                d.activity_type,
            ]
        )
    return buf.getvalue(), "tpo_campus_drives_export.csv"


def create_drive(db: Session, payload: DriveCreate, actor: User) -> DriveOut:
    """Create a campus drive while preventing duplicates for the same company/title/date."""
    company = _get_or_create_company(db, payload.company_name)
    duplicate = db.scalar(
        select(CampusDrive).where(
            CampusDrive.company_id == company.id,
            func.lower(CampusDrive.title) == payload.title.strip().lower(),
            CampusDrive.drive_date == payload.drive_date,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A campus drive with the same company, title, and date already exists.",
        )

    drive = CampusDrive(
        company_id=company.id,
        title=payload.title.strip(),
        drive_date=payload.drive_date,
        time_label=payload.time_label.strip(),
        location=payload.location.strip(),
        activity_type=payload.activity_type.strip(),
        created_by=actor.id,
    )
    db.add(drive)
    db.flush()
    record_audit_log(
        db,
        actor_id=actor.id,
        action="CREATE_CAMPUS_DRIVE",
        entity_type="campus_drive",
        entity_id=drive.id,
        details=f"Scheduled {drive.title} on {drive.drive_date}",
    )
    db.commit()
    db.refresh(drive)
    return DriveOut(
        id=drive.id,
        company_id=drive.company_id,
        company_name=company.name,
        title=drive.title,
        drive_date=drive.drive_date,
        time_label=drive.time_label,
        location=drive.location,
        activity_type=drive.activity_type,
    )


def update_drive(db: Session, drive_id: int, payload: DriveUpdate, actor: User) -> DriveOut:
    """Update an existing campus drive while preserving duplicate protection."""
    drive = db.get(CampusDrive, drive_id)
    if drive is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campus drive not found.")

    company = _get_or_create_company(db, payload.company_name)
    duplicate = db.scalar(
        select(CampusDrive).where(
            CampusDrive.id != drive_id,
            CampusDrive.company_id == company.id,
            func.lower(CampusDrive.title) == payload.title.strip().lower(),
            CampusDrive.drive_date == payload.drive_date,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another campus drive with the same company, title, and date already exists.",
        )

    drive.company_id = company.id
    drive.title = payload.title.strip()
    drive.drive_date = payload.drive_date
    drive.time_label = payload.time_label.strip()
    drive.location = payload.location.strip()
    drive.activity_type = payload.activity_type.strip()

    record_audit_log(
        db,
        actor_id=actor.id,
        action="UPDATE_CAMPUS_DRIVE",
        entity_type="campus_drive",
        entity_id=drive.id,
        details=f"Updated drive {drive.title} ({drive.drive_date})",
    )
    db.commit()
    db.refresh(drive)
    return DriveOut(
        id=drive.id,
        company_id=drive.company_id,
        company_name=company.name,
        title=drive.title,
        drive_date=drive.drive_date,
        time_label=drive.time_label,
        location=drive.location,
        activity_type=drive.activity_type,
    )


def delete_drive(db: Session, drive_id: int, actor: User) -> None:
    """Cancel and remove a scheduled campus drive."""
    drive = db.get(CampusDrive, drive_id)
    if drive is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campus drive not found.")
    title = drive.title
    db.delete(drive)
    record_audit_log(
        db,
        actor_id=actor.id,
        action="DELETE_CAMPUS_DRIVE",
        entity_type="campus_drive",
        entity_id=drive_id,
        details=f"Removed scheduled drive {title}",
    )
    db.commit()


def list_companies(
    db: Session,
    search: str = "",
    industry: str = "All",
) -> list[CompanyOut]:
    """List all recruiting companies with opportunity, drive, and selection counts."""
    stmt = select(Company).order_by(Company.name.asc())
    if search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(Company.name.ilike(term), Company.industry.ilike(term))
        )
    if industry and industry != "All":
        stmt = stmt.where(Company.industry == industry)
    companies = db.scalars(stmt).all()
    jobs = db.scalars(select(JobOpportunity)).all()
    drives = db.scalars(select(CampusDrive)).all()
    placed_students = db.scalars(
        select(StudentProfile).where(StudentProfile.placement_status == "Placed")
    ).all()

    results: list[CompanyOut] = []
    for comp in companies:
        comp_jobs = [j for j in jobs if j.company_id == comp.id]
        comp_drives = [d for d in drives if d.company_id == comp.id]
        selected_count = sum(
            1
            for s in placed_students
            if s.placed_company and s.placed_company.strip().lower() == comp.name.lower()
        )
        results.append(
            CompanyOut(
                id=comp.id,
                name=comp.name,
                industry=comp.industry,
                website=comp.website,
                total_opportunities=len(comp_jobs),
                active_opportunities=sum(1 for j in comp_jobs if j.status == "Active"),
                drives_count=len(comp_drives),
                selected_students_count=selected_count,
                created_at=comp.created_at,
            )
        )
    return results


def create_company(db: Session, payload: CompanyCreate, actor: User) -> CompanyOut:
    existing = db.scalar(
        select(Company).where(func.lower(Company.name) == payload.name.strip().lower())
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A company with this name already exists.",
        )
    comp = Company(
        name=payload.name.strip(),
        industry=payload.industry.strip() or "Information Technology",
        website=payload.website.strip(),
    )
    db.add(comp)
    db.flush()
    record_audit_log(
        db,
        actor_id=actor.id,
        action="CREATE_COMPANY",
        entity_type="company",
        entity_id=comp.id,
        details=f"Added company {comp.name}",
    )
    db.commit()
    db.refresh(comp)
    return CompanyOut(
        id=comp.id,
        name=comp.name,
        industry=comp.industry,
        website=comp.website,
        created_at=comp.created_at,
    )


def update_company(db: Session, company_id: int, payload: CompanyUpdate, actor: User) -> CompanyOut:
    comp = db.get(Company, company_id)
    if comp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    dup = db.scalar(
        select(Company).where(
            Company.id != company_id,
            func.lower(Company.name) == payload.name.strip().lower(),
        )
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another company with this name already exists.",
        )

    comp.name = payload.name.strip()
    comp.industry = payload.industry.strip() or "Information Technology"
    comp.website = payload.website.strip()

    linked_jobs = db.scalars(
        select(JobOpportunity).where(JobOpportunity.company_id == comp.id)
    ).all()
    for job in linked_jobs:
        job.company_name = comp.name

    record_audit_log(
        db,
        actor_id=actor.id,
        action="UPDATE_COMPANY",
        entity_type="company",
        entity_id=comp.id,
        details=f"Updated company {comp.name}",
    )
    db.commit()
    return next(c for c in list_companies(db) if c.id == comp.id)


def delete_company(db: Session, company_id: int, actor: User) -> None:
    comp = db.get(Company, company_id)
    if comp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found.")

    job_count = db.scalar(
        select(func.count(JobOpportunity.id)).where(JobOpportunity.company_id == company_id)
    ) or 0
    if job_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot delete '{comp.name}' because {job_count} opportunity(ies) are linked to it.",
        )

    name = comp.name
    db.delete(comp)
    record_audit_log(
        db,
        actor_id=actor.id,
        action="DELETE_COMPANY",
        entity_type="company",
        entity_id=company_id,
        details=f"Removed company {name}",
    )
    db.commit()


def close_expired_opportunities(db: Session, actor: User) -> dict:
    """Close all Active opportunities whose application deadline has passed."""
    from datetime import date

    expired = db.scalars(
        select(JobOpportunity).where(
            JobOpportunity.status == "Active",
            JobOpportunity.deadline < date.today(),
        )
    ).all()
    closed_ids: list[int] = []
    for job in expired:
        job.status = "Closed"
        closed_ids.append(job.id)
        record_audit_log(
            db,
            actor_id=actor.id,
            action="CLOSE_EXPIRED_OPPORTUNITY",
            entity_type="job_opportunity",
            entity_id=job.id,
            details=f"Closed expired listing '{job.title}' at {job.company_name} (deadline {job.deadline.isoformat()}).",
        )
    db.commit()
    return {"closed_count": len(closed_ids), "closed_ids": closed_ids}


def export_opportunities_csv(db: Session, status_filter: str = "All") -> tuple[str, str]:
    """Export managed job opportunities with eligibility thresholds as CSV."""
    import csv
    import io

    stmt = select(JobOpportunity).order_by(JobOpportunity.deadline.asc(), JobOpportunity.id.desc())
    if status_filter and status_filter != "All":
        stmt = stmt.where(JobOpportunity.status == status_filter)
    jobs = db.scalars(stmt).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["ID", "Company", "Role Title", "Job Type", "Work Mode", "Location", "Package", "Deadline", "Status", "Verified"]
    )
    for job in jobs:
        writer.writerow(
            [
                job.id,
                job.company_name,
                job.title,
                job.job_type,
                job.work_mode or "On-site",
                job.location,
                job.salary_package,
                job.deadline.isoformat(),
                job.status,
                "Yes" if job.is_verified else "No",
            ]
        )
    return buf.getvalue(), "tpo_opportunities_export.csv"
