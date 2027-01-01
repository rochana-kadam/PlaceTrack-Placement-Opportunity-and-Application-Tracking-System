from app.models.admin_assets import RoleInvite, StaffProfile
from app.models.application import Application, ApplicationStatusHistory
from app.models.audit_log import AuditLog
from app.models.company import Company
from app.models.coordinator_assets import (
    CoordinatorInterview,
    CoordinatorInterviewHistory,
    CoordinatorOpportunityAssignment,
    SupportTicket,
    SupportTicketHistory,
    SupportTicketMessage,
)
from app.models.drive import CampusDrive
from app.models.job import JobOpportunity
from app.models.notification import Notification
from app.models.student_profile import StudentProfile
from app.models.student_assets import Certification, Resume, SavedOpportunity, StudentAcademicDetails, StudentProject, StudentSkill
from app.models.user import User

__all__ = [
    "Application",
    "ApplicationStatusHistory",
    "AuditLog",
    "CampusDrive",
    "Company",
    "CoordinatorInterview",
    "CoordinatorInterviewHistory",
    "CoordinatorOpportunityAssignment",
    "JobOpportunity",
    "Notification",
    "StudentProfile",
    "StudentSkill",
    "SupportTicket",
    "SupportTicketHistory",
    "SupportTicketMessage",
    "Resume",
    "RoleInvite",
    "Certification",
    "StaffProfile",
    "StudentAcademicDetails",
    "StudentProject",
    "SavedOpportunity",
    "User",
]
