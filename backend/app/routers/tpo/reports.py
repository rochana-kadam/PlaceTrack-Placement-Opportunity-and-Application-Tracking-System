from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.tpo_misc import PlacementAnalyticsBreakdownResponse, ReportsResponse
from app.services import tpo_dashboard_reports_service

router = APIRouter(prefix="/tpo/reports", tags=["TPO Placement Reports"])


@router.get("", response_model=ReportsResponse)
def get_reports(
    academic_year: str = Query(default="2026–2027"),
    placement_status: Literal["All", "Placed", "Not Placed"] = Query(default="Placed"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> ReportsResponse:
    return tpo_dashboard_reports_service.get_placement_reports(
        db, academic_year=academic_year, placement_status=placement_status
    )


@router.get("/analytics", response_model=PlacementAnalyticsBreakdownResponse)
def get_reports_analytics(
    academic_year: str = Query(default="2026–2027"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> PlacementAnalyticsBreakdownResponse:
    return tpo_dashboard_reports_service.get_placement_analytics_breakdown(
        db, academic_year=academic_year
    )


@router.get("/export/{report_type}")
def export_report(
    report_type: Literal["students", "companies", "applications"],
    academic_year: str = Query(default="2026–2027"),
    placement_status: Literal["All", "Placed", "Not Placed"] = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
    csv_text, filename = tpo_dashboard_reports_service.export_report_csv(
        db,
        report_type=report_type,
        academic_year=academic_year,
        placement_status=placement_status,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
