from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.opportunity import DriveCreate, DriveOut, DriveUpdate
from app.services import tpo_jobs_service

router = APIRouter(prefix="/tpo/drives", tags=["TPO Campus Drives"])


@router.get("", response_model=list[DriveOut])
def list_drives(
    upcoming_only: bool = Query(default=False),
    activity_type: str = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> list[DriveOut]:
    return tpo_jobs_service.list_drives(
        db, upcoming_only=upcoming_only, activity_type=activity_type
    )


@router.get("/export")
def export_drives(
    upcoming_only: bool = Query(default=False),
    activity_type: str = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
    csv_text, filename = tpo_jobs_service.export_drives_csv(
        db, upcoming_only=upcoming_only, activity_type=activity_type
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("", response_model=DriveOut, status_code=status.HTTP_201_CREATED)
def create_drive(
    payload: DriveCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> DriveOut:
    return tpo_jobs_service.create_drive(db, payload, current_user)


@router.put("/{drive_id}", response_model=DriveOut)
def update_drive(
    drive_id: int,
    payload: DriveUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> DriveOut:
    return tpo_jobs_service.update_drive(db, drive_id, payload, current_user)


@router.delete("/{drive_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_drive(
    drive_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> Response:
    tpo_jobs_service.delete_drive(db, drive_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
