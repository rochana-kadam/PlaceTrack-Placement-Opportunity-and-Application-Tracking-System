from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.opportunity import (
    CoordinatorSummaryOut,
    OpportunityCoordinatorAssignRequest,
    OpportunityCreate,
    OpportunityListResponse,
    OpportunityOut,
    OpportunityStatusUpdate,
    OpportunityUpdate,
    OpportunityVerifyUpdate,
)
from app.schemas.student import StudentOut
from app.services import tpo_jobs_service

router = APIRouter(prefix="/tpo/opportunities", tags=["TPO Opportunities"])


@router.get("", response_model=OpportunityListResponse)
def list_opportunities(
    search: str = Query(default=""),
    status_filter: str = Query(default="All", alias="status"),
    job_type: str = Query(default="All"),
    work_mode: str = Query(default="All"),
    sort_by: str = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=5, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> OpportunityListResponse:
    return tpo_jobs_service.list_opportunities(
        db=db,
        search=search,
        status_filter=status_filter,
        job_type=job_type,
        work_mode=work_mode,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=OpportunityOut, status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: OpportunityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> OpportunityOut:
    return tpo_jobs_service.create_opportunity(db, payload, current_user)


@router.get("/export")
def export_opportunities(
    status_filter: str = Query(default="All", alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
    csv_text, filename = tpo_jobs_service.export_opportunities_csv(db, status_filter=status_filter)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/close-expired")
def close_expired_opportunities(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> dict:
    return tpo_jobs_service.close_expired_opportunities(db, current_user)


@router.get("/{opportunity_id}", response_model=OpportunityOut)
def get_opportunity(
    opportunity_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> OpportunityOut:
    return tpo_jobs_service.get_opportunity_detail(db, opportunity_id)


@router.put("/{opportunity_id}", response_model=OpportunityOut)
def update_opportunity(
    opportunity_id: int,
    payload: OpportunityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> OpportunityOut:
    return tpo_jobs_service.update_opportunity(db, opportunity_id, payload, current_user)


@router.patch("/{opportunity_id}/status", response_model=OpportunityOut)
def change_opportunity_status(
    opportunity_id: int,
    payload: OpportunityStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> OpportunityOut:
    return tpo_jobs_service.change_opportunity_status(
        db, opportunity_id, payload.status, current_user
    )


@router.patch("/{opportunity_id}/verify", response_model=OpportunityOut)
def verify_opportunity(
    opportunity_id: int,
    payload: OpportunityVerifyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> OpportunityOut:
    return tpo_jobs_service.verify_opportunity(
        db, opportunity_id, payload.is_verified, current_user
    )


@router.get("/{opportunity_id}/eligible-students", response_model=list[StudentOut])
def eligible_students(
    opportunity_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> list[StudentOut]:
    return tpo_jobs_service.get_eligible_students_for_opportunity(db, opportunity_id)


@router.get("/{opportunity_id}/coordinators", response_model=list[CoordinatorSummaryOut])
def list_opportunity_coordinators(
    opportunity_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> list[CoordinatorSummaryOut]:
    return tpo_jobs_service.get_opportunity_coordinators(db, opportunity_id)


@router.put("/{opportunity_id}/coordinators", response_model=list[CoordinatorSummaryOut])
def assign_opportunity_coordinators(
    opportunity_id: int,
    payload: OpportunityCoordinatorAssignRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> list[CoordinatorSummaryOut]:
    return tpo_jobs_service.assign_opportunity_coordinators(
        db, opportunity_id, payload.coordinator_ids, current_user
    )


@router.delete("/{opportunity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_opportunity(
    opportunity_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> Response:
    tpo_jobs_service.delete_opportunity(db, opportunity_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
