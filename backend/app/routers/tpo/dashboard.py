from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.tpo_misc import DashboardResponse
from app.services.tpo_dashboard_reports_service import get_dashboard_summary

router = APIRouter(prefix="/tpo", tags=["TPO Dashboard"])


@router.get("/dashboard", response_model=DashboardResponse)
def tpo_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> DashboardResponse:
    """Fetch TPO dashboard KPIs, overview bars, upcoming drives, and recent applications."""
    return get_dashboard_summary(db, current_user)
