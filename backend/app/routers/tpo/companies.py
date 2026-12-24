from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.opportunity import CompanyCreate, CompanyOut, CompanyUpdate
from app.services import tpo_jobs_service

router = APIRouter(prefix="/tpo/companies", tags=["TPO Companies"])


@router.get("", response_model=list[CompanyOut])
def list_companies(
    search: str = Query(default=""),
    industry: str = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> list[CompanyOut]:
    return tpo_jobs_service.list_companies(db, search=search, industry=industry)


@router.post("", response_model=CompanyOut, status_code=status.HTTP_201_CREATED)
def create_company(
    payload: CompanyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> CompanyOut:
    return tpo_jobs_service.create_company(db, payload, current_user)


@router.put("/{company_id}", response_model=CompanyOut)
def update_company(
    company_id: int,
    payload: CompanyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> CompanyOut:
    return tpo_jobs_service.update_company(db, company_id, payload, current_user)


@router.delete("/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_company(
    company_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> Response:
    tpo_jobs_service.delete_company(db, company_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
