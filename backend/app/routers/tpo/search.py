from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.tpo_misc import GlobalSearchResponse
from app.services import tpo_misc_service

router = APIRouter(prefix="/tpo/search", tags=["TPO Global Search"])


@router.get("", response_model=GlobalSearchResponse)
def global_search(
    q: str = Query(default=""),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> GlobalSearchResponse:
    return tpo_misc_service.global_search(db, q)
