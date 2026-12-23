from app.models.application import Application, ApplicationStatusHistory
from app.models.audit_log import AuditLog
from app.models.company import Company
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
    "JobOpportunity",
    "Notification",
    "StudentProfile",
    "StudentSkill",
    "Resume",
    "Certification",
    "StudentAcademicDetails",
    "StudentProject",
    "SavedOpportunity",
    "User",
]
