from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

ApplicationStage = Literal[
    "Applied",
    "Under Review",
    "Shortlisted",
    "Assessment",
    "Interview",
    "Selected",
    "Offer Accepted",
    "Offer Declined",
    "Rejected",
    "Withdrawn",
]


class StatusHistoryOut(BaseModel):
    id: int
    status: str
    remarks: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ApplicationRowOut(BaseModel):
    id: int
    application_code: str
    student_id: int
    student_code: str
    student_name: str
    course: str
    company_name: str
    job_id: int
    job_title: str
    applied_at: datetime
    status: str


class ApplicationStats(BaseModel):
    total: int
    applied: int
    shortlisted: int
    selected: int


class ApplicationListResponse(BaseModel):
    stats: ApplicationStats
    items: list[ApplicationRowOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class ApplicationDetailOut(BaseModel):
    id: int
    application_code: str
    status: str
    applied_at: datetime
    student_id: int
    student_code: str
    student_name: str
    course: str
    email: str
    contact_number: str
    company_name: str
    job_id: int
    job_title: str
    job_type: str
    location: str
    salary_package: str
    deadline: date
    tenth_school: str
    tenth_pct: float
    twelfth_college: str
    twelfth_pct: float
    grad_college: str
    grad_pct: float
    current_semester: str
    backlogs: int
    skills: list[str]
    resume_filename: str
    history: list[StatusHistoryOut]


class ApplicationStatusUpdateRequest(BaseModel):
    status: ApplicationStage
    remarks: str = Field(default="", max_length=500)


class BulkApplicationStatusRequest(BaseModel):
    application_ids: list[int] = Field(..., min_length=1, max_length=100)
    status: ApplicationStage
    remarks: str = Field(default="", max_length=500)


class BulkApplicationStatusResponse(BaseModel):
    requested_count: int
    updated_count: int
    skipped_count: int
    updated_ids: list[int] = Field(default_factory=list)
