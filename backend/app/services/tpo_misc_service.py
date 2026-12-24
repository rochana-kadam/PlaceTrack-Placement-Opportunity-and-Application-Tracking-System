import math

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.application import Application
from app.models.audit_log import AuditLog
from app.models.job import JobOpportunity
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.tpo_misc import (
    AuditLogListResponse,
    AuditLogOut,
    GlobalSearchHit,
    GlobalSearchResponse,
)


ENTITY_FILTER_ALIASES = {
    "opportunity": "job_opportunity",
    "student": "student_profile",
    "drive": "campus_drive",
    "settings": "user",
}


def list_audit_logs(
    db: Session,
    search: str = "",
    entity_type: str = "All",
    page: int = 1,
    page_size: int = 10,
) -> AuditLogListResponse:
    """Return paginated immutable TPO audit log entries joined with actor metadata."""
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
    normalized_entity = ENTITY_FILTER_ALIASES.get(entity_type, entity_type)
    if normalized_entity and normalized_entity != "All":
        stmt = stmt.where(AuditLog.entity_type == normalized_entity)
    if search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                AuditLog.action.ilike(term),
                AuditLog.details.ilike(term),
                AuditLog.entity_type.ilike(term),
            )
        )

    logs = db.scalars(stmt).all()
    users_map = {u.id: u for u in db.scalars(select(User)).all()}

    total = len(logs)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = logs[start : start + page_size]

    items = []
    for entry in page_items:
        actor = users_map.get(entry.actor_id) if entry.actor_id else None
        items.append(
            AuditLogOut(
                id=entry.id,
                actor_id=entry.actor_id,
                actor_name=actor.name if actor else "System",
                actor_email=actor.email if actor else "system@placetrack.local",
                action=entry.action,
                entity_type=entry.entity_type,
                entity_id=entry.entity_id,
                details=entry.details,
                created_at=entry.created_at,
            )
        )

    return AuditLogListResponse(
        items=items,
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def global_search(db: Session, q: str) -> GlobalSearchResponse:
    """Search across students, opportunities, and applications for topbar quick-jump."""
    term_raw = q.strip()
    if not term_raw:
        return GlobalSearchResponse(query="", students=[], opportunities=[], applications=[])
    term = f"%{term_raw}%"

    students = db.scalars(
        select(StudentProfile)
        .join(StudentProfile.user)
        .options(joinedload(StudentProfile.user))
        .where(
            or_(
                User.name.ilike(term),
                User.email.ilike(term),
                StudentProfile.student_code.ilike(term),
                StudentProfile.course.ilike(term),
            )
        )
        .limit(5)
    ).all()

    opportunities = db.scalars(
        select(JobOpportunity)
        .where(
            or_(
                JobOpportunity.company_name.ilike(term),
                JobOpportunity.title.ilike(term),
                JobOpportunity.location.ilike(term),
            )
        )
        .limit(5)
    ).all()

    applications = db.scalars(
        select(Application)
        .join(Application.student)
        .join(StudentProfile.user)
        .join(Application.job)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
        .where(
            or_(
                Application.application_code.ilike(term),
                User.name.ilike(term),
                JobOpportunity.company_name.ilike(term),
                JobOpportunity.title.ilike(term),
            )
        )
        .limit(5)
    ).all()

    return GlobalSearchResponse(
        query=term_raw,
        students=[
            GlobalSearchHit(
                id=s.id,
                title=s.user.name,
                subtitle=f"{s.student_code} · {s.course}",
                target=f"/tpo/students?search={s.student_code}",
                badge=s.placement_status,
            )
            for s in students
        ],
        opportunities=[
            GlobalSearchHit(
                id=o.id,
                title=o.title,
                subtitle=f"{o.company_name} · {o.job_type}",
                target=f"/tpo/opportunities?search={o.company_name}",
                badge=o.status,
            )
            for o in opportunities
        ],
        applications=[
            GlobalSearchHit(
                id=a.id,
                title=f"{a.student.user.name} — {a.job.title}",
                subtitle=f"{a.application_code} · {a.job.company_name}",
                target=f"/tpo/applications/{a.id}",
                badge=a.status,
            )
            for a in applications
        ],
    )


def export_audit_logs_csv(
    db: Session,
    search: str = "",
    entity_type: str = "All",
) -> tuple[str, str]:
    """Export filtered immutable audit logs as a CSV report."""
    import csv
    import io

    res = list_audit_logs(
        db=db,
        search=search,
        entity_type=entity_type,
        page=1,
        page_size=5000,
    )
    buf = io.StringIO()
    buf.write("\ufeff")
    writer = csv.writer(buf)
    writer.writerow(["ID", "Timestamp", "Actor", "Actor Email", "Action", "Entity Type", "Entity ID", "Details"])
    for entry in res.items:
        writer.writerow(
            [
                entry.id,
                entry.created_at.isoformat(),
                entry.actor_name,
                entry.actor_email,
                entry.action,
                entry.entity_type,
                entry.entity_id if entry.entity_id is not None else "",
                entry.details,
            ]
        )
    return buf.getvalue(), "tpo_audit_logs.csv"
