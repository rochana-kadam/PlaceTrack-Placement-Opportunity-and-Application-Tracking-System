from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

PlacementStatusOption = Literal["Not Placed", "Placed", "—"]


class StudentCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=180)
    student_code: str = Field(..., min_length=3, max_length=30)
    course: str = Field(..., min_length=1, max_length=50)
    academic_year: str = "2026–2027"
    current_semester: str = "Semester 1"
    contact_number: str = ""
    tenth_school: str = ""
    tenth_pct: float = Field(default=0.0, ge=0, le=100)
    twelfth_college: str = ""
    twelfth_pct: float = Field(default=0.0, ge=0, le=100)
    grad_college: str = ""
    grad_pct: float = Field(default=0.0, ge=0, le=100)
    backlogs: int = Field(default=0, ge=0)
    skills: list[str] = Field(default_factory=list)
    is_eligible: bool = True
    placement_status: PlacementStatusOption = "Not Placed"
    password: str = Field(default="Student@123", min_length=6, max_length=128)


class StudentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    contact_number: str | None = Field(default=None, max_length=40)
    course: str | None = Field(default=None, min_length=1, max_length=50)
    academic_year: str | None = Field(default=None, max_length=30)
    current_semester: str | None = Field(default=None, max_length=40)
    tenth_pct: float | None = Field(default=None, ge=0, le=100)
    twelfth_pct: float | None = Field(default=None, ge=0, le=100)
    grad_pct: float | None = Field(default=None, ge=0, le=100)
    backlogs: int | None = Field(default=None, ge=0)
    skills: list[str] | None = None
    is_eligible: bool | None = None
    placement_status: PlacementStatusOption | None = None
    placed_company: str | None = None
    placed_month: str | None = None


class StudentOut(BaseModel):
    id: int
    student_code: str
    name: str
    email: str
    contact_number: str
    course: str
    academic_year: str
    current_semester: str
    tenth_school: str
    tenth_pct: float
    twelfth_college: str
    twelfth_pct: float
    grad_college: str
    grad_pct: float
    backlogs: int
    skills: list[str]
    resume_filename: str
    is_eligible: bool
    placement_status: str
    placed_company: str | None
    placed_month: str | None = None
    created_at: datetime


class StudentStats(BaseModel):
    total: int
    eligible: int
    placed: int
    not_placed: int


class StudentListResponse(BaseModel):
    stats: StudentStats
    courses: list[str] = Field(default_factory=list)
    academic_years: list[str] = Field(default_factory=list)
    items: list[StudentOut]
    total: int
    page: int
    page_size: int
    total_pages: int
