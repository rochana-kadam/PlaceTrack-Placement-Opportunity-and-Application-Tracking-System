from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.application import ApplicationRowOut
from app.schemas.opportunity import DriveOut


class DashboardKPIs(BaseModel):
    total_students: int
    active_opportunities: int
    total_applications: int
    students_placed: int


class StageCount(BaseModel):
    stage: str
    count: int


class DashboardResponse(BaseModel):
    tpo_first_name: str
    kpis: DashboardKPIs
    stage_overview: list[StageCount]
    upcoming_activities: list[DriveOut]
    recent_applications: list[ApplicationRowOut]
    unread_notifications: int


class ReportKPIs(BaseModel):
    total_registered_students: int
    eligible_students: int
    students_placed: int
    placement_rate: float


class CoursePlacementItem(BaseModel):
    course: str
    placed_count: int


class CompanyPlacementItem(BaseModel):
    company_name: str
    selected_count: int


class MonthlyTrendItem(BaseModel):
    month: str
    placed_count: int


class PlacedStudentReportItem(BaseModel):
    id: int
    student_code: str
    name: str
    email: str
    course: str
    academic_year: str
    grad_pct: float
    placement_status: str
    placed_company: str
    placed_month: str


class AcademicYearSummaryItem(BaseModel):
    academic_year: str
    total_students: int
    eligible_students: int
    placed_students: int
    not_placed_students: int
    placement_rate: float


class ReportsResponse(BaseModel):
    academic_year: str
    placement_status: str = "Placed"
    available_academic_years: list[str] = Field(default_factory=list)
    kpis: ReportKPIs
    status_distribution: list[StageCount]
    total_applications: int
    course_wise: list[CoursePlacementItem]
    company_wise: list[CompanyPlacementItem]
    monthly_trends: list[MonthlyTrendItem]
    placed_students_list: list[PlacedStudentReportItem] = Field(default_factory=list)
    academic_year_wise: list[AcademicYearSummaryItem] = Field(default_factory=list)


class WorkModeBreakdownItem(BaseModel):
    work_mode: str
    opportunities_count: int
    applications_count: int


class CourseConversionItem(BaseModel):
    course: str
    total_students: int
    eligible_students: int
    placed_students: int
    conversion_rate: float


class PlacementAnalyticsBreakdownResponse(BaseModel):
    academic_year: str
    work_mode_breakdown: list[WorkModeBreakdownItem]
    course_conversion: list[CourseConversionItem]
    full_time_count: int
    internship_count: int


class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    category: str
    action_label: str | None
    action_target: str | None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationCounts(BaseModel):
    all: int
    unread: int
    read: int


class NotificationListResponse(BaseModel):
    counts: NotificationCounts
    items: list[NotificationOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class NotificationPreferences(BaseModel):
    new_student_applications: bool = True
    coordinator_status_updates: bool = True
    new_opportunity_activity: bool = False
    upcoming_deadlines: bool = True
    student_account_restrictions: bool = True
    important_announcements: bool = True


class AdminPreferences(BaseModel):
    default_academic_year: str = "2026–2027"
    default_application_view: str = "All Applications"
    records_per_page: Literal[5, 10, 25, 50] = 25


class SettingsResponse(BaseModel):
    name: str
    email: str
    contact_number: str
    role_display: str
    institution: str
    deletion_requested: bool
    notification_preferences: NotificationPreferences
    admin_preferences: AdminPreferences


class ProfileUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    contact_number: str = Field(default="", max_length=40)
    institution: str = Field(default="PlaceTrack College", max_length=180)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)
    confirm_password: str = Field(..., min_length=6, max_length=128)


class PreferencesUpdateRequest(BaseModel):
    notification_preferences: NotificationPreferences
    admin_preferences: AdminPreferences


class AuditLogOut(BaseModel):
    id: int
    actor_id: int | None
    actor_name: str
    actor_email: str
    action: str
    entity_type: str
    entity_id: int | None
    details: str
    created_at: datetime


class AuditLogListResponse(BaseModel):
    items: list[AuditLogOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class GlobalSearchHit(BaseModel):
    id: int
    title: str
    subtitle: str
    target: str
    badge: str | None = None


class GlobalSearchResponse(BaseModel):
    query: str
    students: list[GlobalSearchHit]
    opportunities: list[GlobalSearchHit]
    applications: list[GlobalSearchHit]
