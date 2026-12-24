from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.application import (
    ApplicationDetailOut,
    ApplicationListResponse,
    ApplicationStatusUpdateRequest,
    BulkApplicationStatusRequest,
    BulkApplicationStatusResponse,
)
from app.services import tpo_applications_service

router = APIRouter(prefix="/tpo/applications", tags=["TPO Applications"])


@router.get("", response_model=ApplicationListResponse)
def list_applications(
    search: str = Query(default=""),
    opportunity_id: int | None = Query(default=None),
    status_filter: str = Query(default="All", alias="status"),
    course: str = Query(default="All"),
    sort_by: str = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=5, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> ApplicationListResponse:
    return tpo_applications_service.list_applications(
        db=db,
        search=search,
        opportunity_id=opportunity_id,
        status_filter=status_filter,
        course=course,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.get("/export")
def export_applications(
    search: str = Query(default=""),
    opportunity_id: int | None = Query(default=None),
    status_filter: str = Query(default="All", alias="status"),
    course: str = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
    csv_text, filename = tpo_applications_service.export_applications_csv(
        db=db,
        search=search,
        opportunity_id=opportunity_id,
        status_filter=status_filter,
        course=course,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.patch("/bulk-status", response_model=BulkApplicationStatusResponse)
def bulk_update_status(
    payload: BulkApplicationStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> BulkApplicationStatusResponse:
    return tpo_applications_service.bulk_update_application_status(db, payload, current_user)


@router.get("/{application_id}", response_model=ApplicationDetailOut)
def get_application(
    application_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> ApplicationDetailOut:
    return tpo_applications_service.get_application_detail(db, application_id)


@router.patch("/{application_id}/status", response_model=ApplicationDetailOut)
def update_application_status(
    application_id: int,
    payload: ApplicationStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> ApplicationDetailOut:
    return tpo_applications_service.update_application_status(
        db, application_id, payload, current_user
    )


@router.get("/{application_id}/resume")
def download_resume(
    application_id: int,
    download: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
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
