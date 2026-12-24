from datetime import date, datetime
import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

CoordinatorAppStatus = Literal[
    "Applied",
    "Under Review",
    "Shortlisted",
    "Assessment",
    "Interview",
    "Offer",
    "Selected",
    "Offer Accepted",
    "Offer Declined",
    "Rejected",
    "Withdrawn",
]

InterviewRoundType = Literal[
    "Aptitude Test",
    "Technical Interview",
    "HR Interview",
    "Group Discussion",
    "Other",
]

InterviewModeType = Literal["Online", "Offline"]
InterviewAttendanceType = Literal["Attended", "Absent"]
InterviewResultType = Literal["Pending", "Selected for Next Round", "Rejected", "On Hold"]

SupportStatusType = Literal[
    "Open",
    "In Progress",
    "Waiting for Student",
    "Escalated",
    "Resolved",
    "Closed",
]
SupportCategoryType = Literal[
    "Application Issues",
    "Profile Issues",
    "Opportunity Issues",
    "Interview Issues",
    "Technical Issues",
    "General Queries",
]
SupportPriorityType = Literal["Low", "Medium", "High"]


class CoordinatorSummaryOut(BaseModel):
    coordinator_id: str
    full_name: str
    email: str
    contact_number: str
    designation: str = "Placement Coordinator"
    department: str
    profile_photo: str = "../assets/images/student-avatar-small.png"


class CoordinatorOpportunityOut(BaseModel):
    id: int
    company: str
    role: str
    job_type: str
    work_mode: str = "On-site"
    location: str
    salary_package: str
    deadline: date
    status: str
    description: str
    applications_count: int = 0
    eligible_courses: list[str] = Field(default_factory=list)
    required_skills: list[str] = Field(default_factory=list)


class CoordinatorApplicationRowOut(BaseModel):
    id: int
    application_code: str
    student_id: int
    student_code: str
    student_name: str
    course: str
    opportunity_id: int
    company: str
    role: str
    applied_at: datetime
    status: str


class CoordinatorApplicationHistoryOut(BaseModel):
    history_id: int
    previous_status: str | None = None
    new_status: str
    remarks: str
    updated_by: str
    updated_at: datetime


class CoordinatorCertOut(BaseModel):
    name: str
    issuer: str = ""


class CoordinatorApplicationDetailOut(BaseModel):
    id: int
    application_code: str
    status: str
    applied_at: datetime
    student_id: int
    student_code: str
    student_name: str
    email: str
    contact_number: str
    course: str
    academic_year: str
    tenth_pct: float
    twelfth_pct: float
    grad_pct: float
    backlogs: int
    skills: list[str] = Field(default_factory=list)
    certifications: list[CoordinatorCertOut] = Field(default_factory=list)
    resume_filename: str
    has_resume: bool = False
    opportunity_id: int
    company: str
    role: str
    job_type: str
    work_mode: str = "On-site"
    location: str
    salary_package: str
    deadline: date
    description: str
    allowed_statuses: list[str] = Field(default_factory=list)
    history: list[CoordinatorApplicationHistoryOut] = Field(default_factory=list)


class CoordinatorReviewRequest(BaseModel):
    status: CoordinatorAppStatus
    remarks: str = Field(..., min_length=3, max_length=1500)

    @field_validator("remarks")
    @classmethod
    def _clean_remarks(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Please enter at least 3 characters of review remarks.")
        return cleaned


class CoordinatorInterviewCreate(BaseModel):
    application_id: int = Field(..., gt=0)
    interview_round: InterviewRoundType
    interview_date: date
    interview_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    interview_mode: InterviewModeType
    meeting_link: str = ""
    venue: str = ""
    additional_instructions: str = ""


class CoordinatorInterviewUpdate(BaseModel):
    interview_round: InterviewRoundType | None = None
    interview_date: date | None = None
    interview_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    interview_mode: InterviewModeType | None = None
    meeting_link: str | None = None
    venue: str | None = None
    additional_instructions: str | None = None


class CoordinatorInterviewResultRequest(BaseModel):
    attendance: InterviewAttendanceType
    interview_result: InterviewResultType
    remarks: str = Field(default="", max_length=1200)


class CoordinatorInterviewHistoryOut(BaseModel):
    id: int
    event: str
    details: str
    updated_by: str
    updated_at: datetime


class CoordinatorInterviewOut(BaseModel):
    id: int
    interview_id: str
    application_id: int
    application_code: str
    student_id: int
    student_name: str
    student_code: str
    opportunity_id: int
    company: str
    role: str
    interview_round: str
    interview_date: date
    interview_time: str
    interview_mode: str
    meeting_link: str
    venue: str
    additional_instructions: str
    interview_status: str
    attendance: str
    interview_result: str
    remarks: str
    created_at: datetime
    updated_at: datetime
    history: list[CoordinatorInterviewHistoryOut] = Field(default_factory=list)


class PendingSchedulingItemOut(BaseModel):
    application_id: int
    application_code: str
    applied_at: datetime
    status: str
    student_id: int
    student_name: str
    student_code: str
    opportunity_id: int
    company: str
    role: str


class InterviewOverviewOut(BaseModel):
    total: int
    upcoming: int
    completed: int
    pending: int


class InterviewWorkspaceResponse(BaseModel):
    overview: InterviewOverviewOut
    interviews: list[CoordinatorInterviewOut]
    pending_scheduling: list[PendingSchedulingItemOut]


class SupportMessageOut(BaseModel):
    id: int
    sender_role: str
    sender_name: str
    message: str
    created_at: datetime


class SupportHistoryOut(BaseModel):
    id: int
    action_type: str
    previous_status: str | None = None
    new_status: str | None = None
    description: str
    performed_by_name: str
    performed_by_role: str
    created_at: datetime


class SupportTicketOut(BaseModel):
    id: int
    ticket_id: str
    student_id: int
    student_name: str
    student_code: str
    student_email: str
    student_phone: str
    related_application_id: int | None = None
    related_opportunity_id: int | None = None
    related_company: str | None = None
    related_role: str | None = None
    subject: str
    category: str
    priority: str
    description: str
    status: str
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None
    messages: list[SupportMessageOut] = Field(default_factory=list)
    history: list[SupportHistoryOut] = Field(default_factory=list)


class SupportSummaryOut(BaseModel):
    total: int
    open: int
    in_progress: int
    resolved: int


class SupportListResponse(BaseModel):
    summary: SupportSummaryOut
    items: list[SupportTicketOut]


class SupportTicketCreateRequest(BaseModel):
    student_id: int = Field(..., gt=0)
    subject: str = Field(..., min_length=3, max_length=200)
    category: SupportCategoryType = "General Queries"
    priority: SupportPriorityType = "Medium"
    description: str = Field(..., min_length=3, max_length=3000)
    related_application_id: int | None = None
    related_opportunity_id: int | None = None


class SupportResponseRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


class SupportStatusRequest(BaseModel):
    status: SupportStatusType


class SupportEscalateRequest(BaseModel):
    reason: str = Field(..., min_length=3, max_length=800)
    remarks: str = Field(default="", max_length=1200)


class CoordinatorNotificationOut(BaseModel):
    id: int
    notification_id: str
    notification_type: str
    title: str
    message: str
    related_record_type: str
    related_record_id: str
    related_record_label: str
    is_read: bool
    created_at: datetime


class CoordinatorNotificationListOut(BaseModel):
    unread_count: int
    items: list[CoordinatorNotificationOut]


class CoordinatorProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100)
    contact_number: str = Field(..., min_length=10, max_length=25)
    department: str = Field(..., min_length=1, max_length=120)

    @field_validator("contact_number")
    @classmethod
    def _validate_indian_mobile(cls, value: str) -> str:
        digits = re.sub(r"[\s()-]", "", value).removeprefix("+91")
        if not re.fullmatch(r"[6-9]\d{9}", digits):
            raise ValueError("Enter a valid 10-digit Indian mobile number.")
        return f"+91 {digits}"


class CoordinatorPasswordChange(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _strong_password(cls, value: str) -> str:
        if not re.search(r"[a-z]", value) or not re.search(r"[A-Z]", value) or not re.search(r"\d", value):
            raise ValueError("Password must include upper and lower case letters and a number.")
        return value


class CoordinatorPreferencesPayload(BaseModel):
    preferences: dict[str, bool]


class CoordinatorDashboardKPIs(BaseModel):
    assigned_opportunities: int
    total_applications: int
    pending_reviews: int
    upcoming_interviews: int


class CoordinatorDashboardResponse(BaseModel):
    profile: CoordinatorSummaryOut
    kpis: CoordinatorDashboardKPIs
    opportunities: list[CoordinatorOpportunityOut]
    applications_requiring_attention: list[CoordinatorApplicationRowOut]
    upcoming_interviews: list[CoordinatorInterviewOut]
    recent_activity: list[CoordinatorNotificationOut]
    unread_notifications: int


class StatusBreakdownItem(BaseModel):
    label: str
    count: int


class CoordinatorAnalyticsOut(BaseModel):
    assigned_opportunities: int
    total_applications: int
    shortlist_rate_pct: float
    interview_completion_pct: float
    open_support_tickets: int
    status_breakdown: list[StatusBreakdownItem] = Field(default_factory=list)
    opportunity_breakdown: list[StatusBreakdownItem] = Field(default_factory=list)
