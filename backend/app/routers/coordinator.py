from pathlib import Path

from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_coordinator
from app.models.student_assets import Resume
from app.models.user import User
from app.schemas.coordinator import (
    CoordinatorAnalyticsOut,
    CoordinatorApplicationDetailOut,
    CoordinatorApplicationRowOut,
    CoordinatorDashboardResponse,
    CoordinatorInterviewCreate,
    CoordinatorInterviewOut,
    CoordinatorInterviewResultRequest,
    CoordinatorInterviewUpdate,
    CoordinatorNotificationListOut,
    CoordinatorNotificationOut,
    CoordinatorOpportunityOut,
    CoordinatorPasswordChange,
    CoordinatorPreferencesPayload,
    CoordinatorProfileUpdate,
    CoordinatorReviewRequest,
    CoordinatorSummaryOut,
    InterviewWorkspaceResponse,
    PendingSchedulingItemOut,
    SupportEscalateRequest,
    SupportListResponse,
    SupportResponseRequest,
    SupportStatusRequest,
    SupportTicketCreateRequest,
    SupportTicketOut,
)
from app.services import (
    coordinator_interviews_support_service as int_sup_svc,
    coordinator_settings_notifications_service as set_notif_svc,
    coordinator_workspace_service as ws_svc,
    tpo_applications_service,
)

router = APIRouter(prefix="/coordinator", tags=["Coordinator"])
RESUME_UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "resumes"


@router.get("/dashboard", response_model=CoordinatorDashboardResponse)
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorDashboardResponse:
    return ws_svc.get_dashboard(db, current_user)


@router.get("/analytics", response_model=CoordinatorAnalyticsOut)
def get_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorAnalyticsOut:
    return ws_svc.get_coordinator_analytics(db, current_user)


@router.get("/opportunities", response_model=list[CoordinatorOpportunityOut])
def list_assigned_opportunities(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> list[CoordinatorOpportunityOut]:
    return ws_svc.list_assigned_opportunities(db, current_user)


@router.get("/opportunities/{opportunity_id}", response_model=CoordinatorOpportunityOut)
def get_assigned_opportunity(
    opportunity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorOpportunityOut:
    return ws_svc.get_assigned_opportunity_detail(db, current_user, opportunity_id)


@router.get("/applications", response_model=list[CoordinatorApplicationRowOut])
def list_applications(
    status_filter: str = Query(default="All", alias="status"),
    search: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> list[CoordinatorApplicationRowOut]:
    return ws_svc.list_applications(db, current_user, status_filter=status_filter, search=search)


@router.get(
    "/applications/pending-scheduling",
    response_model=list[PendingSchedulingItemOut],
)
def list_pending_scheduling(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> list[PendingSchedulingItemOut]:
    return int_sup_svc.get_interview_workspace(db, current_user).pending_scheduling


@router.get("/applications/export")
def export_assigned_applications(
    status_filter: str = Query(default="All", alias="status"),
    search: str = Query(default=""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> Response:
    csv_text, filename = ws_svc.export_assigned_applications_csv(
        db, current_user, status_filter=status_filter, search=search
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/applications/{application_id}", response_model=CoordinatorApplicationDetailOut)
def get_application_detail(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorApplicationDetailOut:
    return ws_svc.get_application_detail(db, current_user, application_id)


@router.patch(
    "/applications/{application_id}/status",
    response_model=CoordinatorApplicationDetailOut,
)
def review_application(
    application_id: int,
    payload: CoordinatorReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorApplicationDetailOut:
    return ws_svc.review_application(db, current_user, application_id, payload)


@router.get("/applications/{application_id}/resume")
def download_applicant_resume(
    application_id: int,
    download: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> Response:
    app = ws_svc.get_scoped_application_or_404(db, current_user.id, application_id)
    uploaded = db.scalar(select(Resume).where(Resume.student_id == app.student_id))
    if uploaded is not None:
        disk_path = RESUME_UPLOAD_DIR / uploaded.storage_name
        if disk_path.is_file():
            disposition = "attachment" if download else "inline"
            return FileResponse(
                disk_path,
                media_type="application/pdf",
                filename=uploaded.file_name,
                content_disposition_type=disposition,
            )
    detail = tpo_applications_service.get_application_detail(db, application_id)
    pdf_bytes = tpo_applications_service.build_resume_pdf_bytes(detail)
    disposition = "attachment" if download else "inline"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disposition}; filename="{detail.resume_filename}"'
        },
    )


@router.get("/interviews", response_model=InterviewWorkspaceResponse)
def get_interview_workspace(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> InterviewWorkspaceResponse:
    return int_sup_svc.get_interview_workspace(db, current_user)


@router.get("/interviews/export")
def export_interviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> Response:
    csv_text, filename = int_sup_svc.export_coordinator_interviews_csv(db, current_user)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/interviews/{interview_id}", response_model=CoordinatorInterviewOut)
def get_interview_detail(
    interview_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorInterviewOut:
    return int_sup_svc.get_interview_detail(db, current_user, interview_id)


@router.post(
    "/interviews",
    response_model=CoordinatorInterviewOut,
    status_code=status.HTTP_201_CREATED,
)
def schedule_interview(
    payload: CoordinatorInterviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorInterviewOut:
    return int_sup_svc.create_interview(db, current_user, payload)


@router.patch("/interviews/{interview_id}", response_model=CoordinatorInterviewOut)
@router.post("/interviews/{interview_id}/reschedule", response_model=CoordinatorInterviewOut)
def reschedule_interview(
    interview_id: str,
    payload: CoordinatorInterviewUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorInterviewOut:
    return int_sup_svc.update_interview(db, current_user, interview_id, payload)


@router.patch("/interviews/{interview_id}/result", response_model=CoordinatorInterviewOut)
def update_interview_result(
    interview_id: str,
    payload: CoordinatorInterviewResultRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorInterviewOut:
    return int_sup_svc.update_interview_result(db, current_user, interview_id, payload)


@router.post("/interviews/{interview_id}/cancel", response_model=CoordinatorInterviewOut)
def cancel_interview(
    interview_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorInterviewOut:
    return int_sup_svc.cancel_interview(db, current_user, interview_id)


@router.get("/support", response_model=SupportListResponse)
def list_support_tickets(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> SupportListResponse:
    return int_sup_svc.list_support_tickets(db, current_user)


@router.post(
    "/support",
    response_model=SupportTicketOut,
    status_code=status.HTTP_201_CREATED,
)
def create_support_ticket(
    payload: SupportTicketCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> SupportTicketOut:
    return int_sup_svc.create_support_ticket(db, current_user, payload)


@router.get("/support/{ticket_id}", response_model=SupportTicketOut)
def get_support_ticket(
    ticket_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> SupportTicketOut:
    return int_sup_svc.get_support_ticket_detail(db, current_user, ticket_id)


@router.post("/support/{ticket_id}/responses", response_model=SupportTicketOut)
def add_support_response(
    ticket_id: str,
    payload: SupportResponseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> SupportTicketOut:
    return int_sup_svc.add_support_response(db, current_user, ticket_id, payload)


@router.patch("/support/{ticket_id}/status", response_model=SupportTicketOut)
def update_support_status(
    ticket_id: str,
    payload: SupportStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> SupportTicketOut:
    return int_sup_svc.update_support_status(db, current_user, ticket_id, payload)


@router.post("/support/{ticket_id}/escalate", response_model=SupportTicketOut)
def escalate_support_ticket(
    ticket_id: str,
    payload: SupportEscalateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> SupportTicketOut:
    return int_sup_svc.escalate_support_ticket(db, current_user, ticket_id, payload)


@router.get("/notifications", response_model=CoordinatorNotificationListOut)
def list_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorNotificationListOut:
    return set_notif_svc.list_notifications(db, current_user)


@router.get("/notifications/unread-count")
def unread_notifications_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> dict[str, int]:
    return {"unread_count": set_notif_svc.unread_notification_count(db, current_user)}


@router.patch("/notifications/{notification_id}/read", response_model=CoordinatorNotificationOut)
def mark_notification_read(
    notification_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorNotificationOut:
    return set_notif_svc.mark_notification_read(db, current_user, notification_id)


@router.patch("/notifications/read-all")
@router.post("/notifications/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> dict[str, int]:
    return {"unread_count": set_notif_svc.mark_all_notifications_read(db, current_user)}


@router.get("/profile", response_model=CoordinatorSummaryOut)
def get_profile(
    current_user: User = Depends(require_coordinator),
) -> CoordinatorSummaryOut:
    return set_notif_svc.get_profile(current_user)


@router.patch("/profile", response_model=CoordinatorSummaryOut)
@router.put("/profile", response_model=CoordinatorSummaryOut)
def update_profile(
    payload: CoordinatorProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> CoordinatorSummaryOut:
    return set_notif_svc.update_profile(db, current_user, payload)


@router.get("/notification-preferences")
def get_preferences(
    current_user: User = Depends(require_coordinator),
) -> dict[str, dict[str, bool]]:
    return {"preferences": set_notif_svc.get_preferences(current_user)}


@router.patch("/notification-preferences")
@router.put("/notification-preferences")
def update_preferences(
    payload: CoordinatorPreferencesPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> dict[str, dict[str, bool]]:
    return {"preferences": set_notif_svc.update_preferences(db, current_user, payload.preferences)}


@router.patch("/password")
@router.put("/password")
def change_password(
    payload: CoordinatorPasswordChange,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> dict[str, str]:
    set_notif_svc.change_password(db, current_user, payload)
    return {"message": "Password updated successfully."}


@router.post("/deletion-request")
def request_deletion(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
) -> dict[str, str]:
    return set_notif_svc.request_account_deletion(db, current_user)
