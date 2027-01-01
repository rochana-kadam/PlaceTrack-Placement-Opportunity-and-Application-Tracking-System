import csv
import io
from collections import Counter
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.application import Application
from app.models.drive import CampusDrive
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.schemas.application import ApplicationRowOut
from app.schemas.opportunity import DriveOut
from app.schemas.tpo_misc import (
    AcademicYearSummaryItem,
    CompanyPlacementItem,
    CourseConversionItem,
    CoursePlacementItem,
    DashboardKPIs,
    DashboardResponse,
    MonthlyTrendItem,
    PlacedStudentReportItem,
    PlacementAnalyticsBreakdownResponse,
    ReportKPIs,
    ReportsResponse,
    StageCount,
    WorkModeBreakdownItem,
)

DASHBOARD_STAGES = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"]
REPORT_STAGES = [
    "Applied",
    "Under Review",
    "Shortlisted",
    "Assessment",
    "Interview",
    "Selected",
    "Rejected",
]
MONTH_ORDER = ["Aug", "Sep", "Oct", "Nov", "Dec"]


def get_dashboard_summary(db: Session, current_user: User) -> DashboardResponse:
    """Aggregate KPI counts, stage overview bars, upcoming drives, and recent applications."""
    total_students = db.scalar(select(func.count(StudentProfile.id))) or 0
    active_opportunities = (
        db.scalar(
            select(func.count(JobOpportunity.id)).where(JobOpportunity.status == "Active")
        )
        or 0
    )
    total_applications = db.scalar(select(func.count(Application.id))) or 0
    students_placed = (
        db.scalar(
            select(func.count(StudentProfile.id)).where(
                StudentProfile.placement_status == "Placed"
            )
        )
        or 0
    )

    stage_rows = db.execute(
        select(Application.status, func.count(Application.id)).group_by(Application.status)
    ).all()
    stage_map = dict(stage_rows)
    stage_overview = [
        StageCount(stage=stage, count=stage_map.get(stage, 0)) for stage in DASHBOARD_STAGES
    ]

    drives = db.scalars(
        select(CampusDrive)
        .options(joinedload(CampusDrive.company))
        .where(CampusDrive.drive_date >= date.today())
        .order_by(CampusDrive.drive_date.asc())
        .limit(5)
    ).all()
    upcoming = [
        DriveOut(
            id=d.id,
            company_name=d.company.name if d.company else None,
            title=d.title,
            drive_date=d.drive_date,
            time_label=d.time_label,
            location=d.location,
            activity_type=d.activity_type,
        )
        for d in drives
    ]

    recent = db.scalars(
        select(Application)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
        .order_by(Application.applied_at.desc(), Application.id.desc())
        .limit(4)
    ).all()
    recent_rows = [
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
        for app in recent
    ]

    unread_notifications = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )

    first_name = current_user.name.split()[0] if current_user.name else "Officer"
    return DashboardResponse(
        tpo_first_name=first_name,
        kpis=DashboardKPIs(
            total_students=total_students,
            active_opportunities=active_opportunities,
            total_applications=total_applications,
            students_placed=students_placed,
        ),
        stage_overview=stage_overview,
        upcoming_activities=upcoming,
        recent_applications=recent_rows,
        unread_notifications=unread_notifications,
    )


DEFAULT_REPORT_YEARS = {"2026–2027", "2025–2026", "2024–2025", "2023–2024"}


def _matches_placement_filter(profile: StudentProfile, placement_status: str) -> bool:
    if placement_status == "Placed":
        return profile.placement_status == "Placed"
    if placement_status == "Not Placed":
        return profile.placement_status != "Placed"
    return True


def get_placement_reports(
    db: Session,
    academic_year: str = "2026–2027",
    placement_status: str = "Placed",
) -> ReportsResponse:
    """Compute placement KPIs, chart breakdowns, placed student list, and year-wise summary."""
    all_students = db.scalars(
        select(StudentProfile).options(joinedload(StudentProfile.user))
    ).all()
    available_years = sorted(
        DEFAULT_REPORT_YEARS | {s.academic_year for s in all_students if s.academic_year},
        reverse=True,
    )
    all_courses = sorted({s.course for s in all_students if s.course})

    if academic_year and academic_year != "All Years":
        students = [s for s in all_students if s.academic_year == academic_year]
    else:
        students = all_students

    total_registered = len(students)
    eligible_students = sum(1 for s in students if s.is_eligible)
    placed_students = [s for s in students if s.placement_status == "Placed"]
    placed_count = len(placed_students)
    placement_rate = round((placed_count / eligible_students) * 100, 1) if eligible_students else 0.0

    filtered_list_students = sorted(
        [s for s in students if _matches_placement_filter(s, placement_status)],
        key=lambda s: (0 if s.placement_status == "Placed" else 1, s.user.name.lower()),
    )
    placed_students_list = [
        PlacedStudentReportItem(
            id=s.id,
            student_code=s.student_code,
            name=s.user.name,
            email=s.user.email,
            course=s.course,
            academic_year=s.academic_year,
            grad_pct=s.grad_pct,
            placement_status=s.placement_status,
            placed_company=s.placed_company or "—",
            placed_month=s.placed_month or "—",
        )
        for s in filtered_list_students
    ]

    year_buckets: dict[str, list[StudentProfile]] = {}
    for prof in all_students:
        yr = prof.academic_year or "Unspecified"
        year_buckets.setdefault(yr, []).append(prof)
    academic_year_wise: list[AcademicYearSummaryItem] = []
    for yr in sorted(year_buckets.keys(), reverse=True):
        yr_students = year_buckets[yr]
        yr_elig = sum(1 for s in yr_students if s.is_eligible)
        yr_placed = sum(1 for s in yr_students if s.placement_status == "Placed")
        yr_rate = round((yr_placed / yr_elig) * 100, 1) if yr_elig else 0.0
        academic_year_wise.append(
            AcademicYearSummaryItem(
                academic_year=yr,
                total_students=len(yr_students),
                eligible_students=yr_elig,
                placed_students=yr_placed,
                not_placed_students=len(yr_students) - yr_placed,
                placement_rate=yr_rate,
            )
        )

    student_ids = {s.id for s in students}
    apps = db.scalars(
        select(Application).options(joinedload(Application.job))
    ).all()
    filtered_apps = [a for a in apps if a.student_id in student_ids] if academic_year != "All Years" else apps

    app_counts = Counter(a.status for a in filtered_apps)
    status_distribution = [
        StageCount(stage=stage, count=app_counts.get(stage, 0)) for stage in REPORT_STAGES
    ]

    course_counter = Counter(s.course for s in placed_students)
    for course in all_courses:
        course_counter.setdefault(course, 0)
    course_wise = [
        CoursePlacementItem(course=course, placed_count=count)
        for course, count in sorted(course_counter.items(), key=lambda item: (-item[1], item[0]))
    ]

    company_counter = Counter(
        s.placed_company for s in placed_students if s.placed_company
    )
    company_wise = [
        CompanyPlacementItem(company_name=company, selected_count=count)
        for company, count in company_counter.most_common(8)
    ]

    month_counter = Counter(s.placed_month for s in placed_students if s.placed_month)
    months = list(MONTH_ORDER)
    for m in month_counter:
        if m not in months:
            months.append(m)
    monthly_trends = [
        MonthlyTrendItem(month=m, placed_count=month_counter.get(m, 0)) for m in months
    ]

    return ReportsResponse(
        academic_year=academic_year,
        placement_status=placement_status,
        available_academic_years=available_years,
        kpis=ReportKPIs(
            total_registered_students=total_registered,
            eligible_students=eligible_students,
            students_placed=placed_count,
            placement_rate=placement_rate,
        ),
        status_distribution=status_distribution,
        total_applications=len(filtered_apps),
        course_wise=course_wise,
        company_wise=company_wise,
        monthly_trends=monthly_trends,
        placed_students_list=placed_students_list,
        academic_year_wise=academic_year_wise,
    )


def export_report_csv(
    db: Session,
    report_type: str,
    academic_year: str = "2026–2027",
    placement_status: str = "All",
) -> tuple[str, str]:
    """Generate UTF-8 BOM CSV content and filename for student, company, or application reports."""
    output = io.StringIO()
    output.write("\ufeff")
    writer = csv.writer(output)

    if report_type == "students":
        writer.writerow(["Student ID", "Name", "Course", "Academic Year", "Email", "Graduation %", "Placement Status", "Placed Company"])
        stmt = select(StudentProfile).options(joinedload(StudentProfile.user))
        if academic_year and academic_year != "All Years":
            stmt = stmt.where(StudentProfile.academic_year == academic_year)
        rows = [prof for prof in db.scalars(stmt).all() if _matches_placement_filter(prof, placement_status)]
        for prof in rows:
            writer.writerow([
                prof.student_code,
                prof.user.name,
                prof.course,
                prof.academic_year,
                prof.user.email,
                f"{prof.grad_pct}%",
                prof.placement_status,
                prof.placed_company or "",
            ])
        return output.getvalue(), "student_placement_report.csv"

    if report_type == "companies":
        writer.writerow(["Company Name", "Selected Students"])
        report = get_placement_reports(db, academic_year=academic_year)
        for item in report.company_wise:
            writer.writerow([item.company_name, item.selected_count])
        return output.getvalue(), "company_wise_placement_report.csv"

    writer.writerow(["Application ID", "Student Name", "Course", "Academic Year", "Company", "Job Title", "Status", "Applied Date"])
    stmt = (
        select(Application)
        .join(Application.student)
        .options(
            joinedload(Application.student).joinedload(StudentProfile.user),
            joinedload(Application.job),
        )
        .order_by(Application.applied_at.desc())
    )
    if academic_year and academic_year != "All Years":
        stmt = stmt.where(StudentProfile.academic_year == academic_year)
    apps = db.scalars(stmt).all()
    for app in apps:
        writer.writerow([
            app.application_code,
            app.student.user.name,
            app.student.course,
            app.student.academic_year,
            app.job.company_name,
            app.job.title,
            app.status,
            app.applied_at.strftime("%Y-%m-%d"),
        ])
    return output.getvalue(), "application_status_report.csv"


def get_placement_analytics_breakdown(
    db: Session,
    academic_year: str = "2026–2027",
) -> PlacementAnalyticsBreakdownResponse:
    """Compute work-mode distribution, job-type counts, and course conversion ratios."""
    all_students = db.scalars(select(StudentProfile)).all()
    if academic_year and academic_year != "All Years":
        students = [s for s in all_students if s.academic_year == academic_year]
    else:
        students = all_students

    course_groups: dict[str, dict[str, int]] = {}
    for prof in students:
        bucket = course_groups.setdefault(
            prof.course, {"total": 0, "eligible": 0, "placed": 0}
        )
        bucket["total"] += 1
        if prof.is_eligible:
            bucket["eligible"] += 1
        if prof.placement_status == "Placed":
            bucket["placed"] += 1

    course_conversion = []
    for course_name, counts in sorted(course_groups.items()):
        denom = counts["eligible"] or counts["total"]
        rate = round((counts["placed"] / denom) * 100, 1) if denom else 0.0
        course_conversion.append(
            CourseConversionItem(
                course=course_name,
                total_students=counts["total"],
                eligible_students=counts["eligible"],
                placed_students=counts["placed"],
                conversion_rate=rate,
            )
        )

    jobs = db.scalars(select(JobOpportunity)).all()
    apps = db.scalars(select(Application).options(joinedload(Application.job))).all()
    mode_opps: Counter[str] = Counter((job.work_mode or "On-site") for job in jobs)
    mode_apps: Counter[str] = Counter(
        (app.job.work_mode or "On-site") for app in apps if app.job is not None
    )
    all_modes = sorted(set(mode_opps.keys()) | {"On-site", "Hybrid", "Remote"})
    work_mode_breakdown = [
        WorkModeBreakdownItem(
            work_mode=mode,
            opportunities_count=mode_opps.get(mode, 0),
            applications_count=mode_apps.get(mode, 0),
        )
        for mode in all_modes
    ]

    full_time_count = sum(1 for job in jobs if job.job_type == "Full-time")
    internship_count = sum(1 for job in jobs if job.job_type == "Internship")
    return PlacementAnalyticsBreakdownResponse(
        academic_year=academic_year,
        work_mode_breakdown=work_mode_breakdown,
        course_conversion=course_conversion,
        full_time_count=full_time_count,
        internship_count=internship_count,
    )
