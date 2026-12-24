from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.tpo_misc import AuditLogListResponse
from app.services import tpo_misc_service

router = APIRouter(prefix="/tpo/audit-logs", tags=["TPO Audit Logs"])


@router.get("", response_model=AuditLogListResponse)
def list_audit_logs(
    search: str = Query(default=""),
    entity_type: str = Query(default="All"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> AuditLogListResponse:
    return tpo_misc_service.list_audit_logs(
        db=db,
        search=search,
        entity_type=entity_type,
        page=page,
        page_size=page_size,
    )


@router.get("/export")
def export_audit_logs(
    search: str = Query(default=""),
    entity_type: str = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
    csv_text, filename = tpo_misc_service.export_audit_logs_csv(
        db=db,
        search=search,
        entity_type=entity_type,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
