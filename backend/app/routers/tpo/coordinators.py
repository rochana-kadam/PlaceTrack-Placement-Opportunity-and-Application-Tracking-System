from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.opportunity import CoordinatorSummaryOut
from app.services import tpo_jobs_service

router = APIRouter(prefix="/tpo/coordinators", tags=["TPO Coordinators"])


@router.get("", response_model=list[CoordinatorSummaryOut])
def list_coordinators(
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> list[CoordinatorSummaryOut]:
    return tpo_jobs_service.list_coordinators(db)
