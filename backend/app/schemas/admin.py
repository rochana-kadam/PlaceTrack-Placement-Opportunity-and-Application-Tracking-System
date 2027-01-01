from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

InviteTargetRole = Literal["TPO", "PLACEMENT_COORDINATOR"]
InviteStatusType = Literal["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"]


def _validate_email_format(value: str) -> str:
    cleaned = value.strip().lower()
    if "@" not in cleaned or cleaned.startswith("@") or cleaned.endswith("@"):
        raise ValueError("Enter a valid email address.")
    local, domain = cleaned.rsplit("@", 1)
    if not local or "." not in domain or domain.startswith(".") or domain.endswith("."):
        raise ValueError("Enter a valid email address.")
    return cleaned


class InviteCreateRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=180)
    target_role: InviteTargetRole
    department: str = Field(default="", max_length=160)

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return _validate_email_format(value)

    @field_validator("department")
    @classmethod
    def _clean_department(cls, value: str) -> str:
        return value.strip()


class InviteOut(BaseModel):
    id: int
    email: str
    target_role: str
    department: str
    status: InviteStatusType
    created_at: datetime
    expires_at: datetime
    used_at: datetime | None = None
    revoked_at: datetime | None = None
    created_by: int | None = None
    email_sent: bool | None = None
    message: str | None = None


class InviteVerifyResponse(BaseModel):
    valid: bool
    status: InviteStatusType | Literal["INVALID"]
    masked_email: str | None = None
    target_role: str | None = None
    department: str | None = None
    expires_at: datetime | None = None
    message: str


class InviteAcceptRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=256)
    email: str = Field(..., min_length=5, max_length=180)
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    contact_number: str = Field(default="", max_length=40)
    institution: str = Field(default="", max_length=180)

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return _validate_email_format(value)

    @field_validator("full_name", "contact_number", "institution")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        return value.strip()


class StaffMemberOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    contact_number: str
    institution: str
    is_active: bool
    staff_code: str | None = None
    department: str = ""
    created_at: datetime


class StaffStatusUpdateRequest(BaseModel):
    is_active: bool


class AdminDashboardKPIs(BaseModel):
    total_students: int
    total_tpos: int
    total_coordinators: int
    total_invites: int
    pending_invites: int
    accepted_invites: int
    expired_invites: int
    revoked_invites: int


class AdminDashboardResponse(BaseModel):
    kpis: AdminDashboardKPIs
    recent_invites: list[InviteOut]
    unread_notifications: int
