from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

OfferingStatus = Literal["Active", "Draft", "Closed"]
JobTypeOption = Literal["Full-time", "Internship"]
WorkModeOption = Literal["On-site", "Hybrid", "Remote"]


class CompanyCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    industry: str = Field(default="Information Technology", max_length=120)
    website: str = Field(default="", max_length=255)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Company name is required.")
        return cleaned


class CompanyUpdate(CompanyCreate):
    pass


class CompanyOut(BaseModel):
    id: int
    name: str
    industry: str
    website: str
    total_opportunities: int = 0
    active_opportunities: int = 0
    drives_count: int = 0
    selected_students_count: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class OpportunityBase(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=160)
    title: str = Field(..., min_length=1, max_length=180)
    description: str = ""
    job_type: JobTypeOption = "Full-time"
    work_mode: WorkModeOption = "On-site"
    location: str = ""
    salary_package: str = ""
    deadline: date
    external_link: str | None = None
    instructions: str = ""
    status: OfferingStatus = "Draft"
    min_10th_pct: float | None = Field(default=None, ge=0, le=100)
    min_12th_pct: float | None = Field(default=None, ge=0, le=100)
    min_grad_pct: float | None = Field(default=None, ge=0, le=100)
    eligible_courses: list[str] = Field(default_factory=list)
    required_skills: list[str] = Field(default_factory=list)
    additional_requirements: str = ""

    @field_validator("company_name", "title")
    @classmethod
    def _strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field is required.")
        return cleaned

    @field_validator("external_link")
    @classmethod
    def _validate_https_url(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        cleaned = value.strip()
        if not cleaned.startswith("https://"):
            raise ValueError("Enter a valid URL starting with https://.")
        return cleaned


class OpportunityCreate(OpportunityBase):
    pass


class OpportunityUpdate(OpportunityBase):
    pass


class OpportunityStatusUpdate(BaseModel):
    status: OfferingStatus


class OpportunityVerifyUpdate(BaseModel):
    is_verified: bool


class OpportunityOut(BaseModel):
    id: int
    company_id: int
    company_name: str
    title: str
    description: str
    job_type: str
    work_mode: str = "On-site"
    location: str
    salary_package: str
    deadline: date
    external_link: str | None
    instructions: str
    status: str
    min_10th_pct: float | None
    min_12th_pct: float | None
    min_grad_pct: float | None
    eligible_courses: list[str]
    required_skills: list[str]
    additional_requirements: str
    is_verified: bool
    applicant_count: int = 0
    eligible_count: int = 0
    assigned_coordinator_ids: list[int] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class CoordinatorSummaryOut(BaseModel):
    id: int
    name: str
    email: str
    institution: str

    model_config = {"from_attributes": True}


class OpportunityCoordinatorAssignRequest(BaseModel):
    coordinator_ids: list[int] = Field(default_factory=list)


class OpportunityStats(BaseModel):
    total: int
    active: int
    draft: int
    closed: int


class OpportunityListResponse(BaseModel):
    stats: OpportunityStats
    items: list[OpportunityOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class DriveCreate(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=160)
    title: str = Field(..., min_length=1, max_length=200)
    drive_date: date
    time_label: str = "10:00 AM"
    location: str = "Placement cell"
    activity_type: str = "Drive"


class DriveUpdate(DriveCreate):
    pass


class DriveOut(BaseModel):
    id: int
    company_id: int | None = None
    company_name: str | None = None
    title: str
    drive_date: date
    time_label: str
    location: str
    activity_type: str

    model_config = {"from_attributes": True}
