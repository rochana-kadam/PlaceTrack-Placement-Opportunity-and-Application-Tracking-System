from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_tpo
from app.models.user import User
from app.schemas.application import ApplicationRowOut
from app.schemas.bulk_import import (
    BatchEligibilityResult,
    BulkStudentCsvRequest,
    BulkStudentImportResult,
)
from app.schemas.student import StudentCreate, StudentListResponse, StudentOut, StudentUpdate
from app.services import tpo_bulk_import_service, tpo_students_service

router = APIRouter(prefix="/tpo/students", tags=["TPO Students"])


@router.get("", response_model=StudentListResponse)
def list_students(
    search: str = Query(default=""),
    course: str = Query(default="All"),
    academic_year: str = Query(default="All Years"),
    placement_status: str = Query(default="All"),
    eligibility: str = Query(default="All"),
    sort_by: str = Query(default="recent"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=3, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> StudentListResponse:
    return tpo_students_service.list_students(
        db=db,
        search=search,
        course=course,
        academic_year=academic_year,
        placement_status=placement_status,
        eligibility=eligibility,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.get("/export")
def export_students(
    search: str = Query(default=""),
    course: str = Query(default="All"),
    academic_year: str = Query(default="All Years"),
    placement_status: str = Query(default="All"),
    eligibility: str = Query(default="All"),
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> Response:
    csv_text, filename = tpo_students_service.export_students_csv(
        db=db,
        search=search,
        course=course,
        academic_year=academic_year,
        placement_status=placement_status,
        eligibility=eligibility,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/import-template")
def download_import_template(_: User = Depends(require_tpo)) -> Response:
    csv_text = tpo_bulk_import_service.build_student_csv_template()
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="placetrack_students_template.csv"'},
    )


@router.post("/import-csv", response_model=BulkStudentImportResult)
def import_students_csv(
    payload: BulkStudentCsvRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> BulkStudentImportResult:
    try:
        return tpo_bulk_import_service.import_students_csv(
            db,
            csv_text=payload.csv_text,
            actor=current_user,
            default_password=payload.default_password,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/recalculate-eligibility", response_model=BatchEligibilityResult)
def recalculate_eligibility(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> BatchEligibilityResult:
    data = tpo_students_service.recalculate_all_student_eligibility(db, current_user)
    return BatchEligibilityResult(**data)


@router.post("", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> StudentOut:
    return tpo_students_service.create_student(db, payload, current_user)


@router.get("/{student_id}", response_model=StudentOut)
def get_student(
    student_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> StudentOut:
    return tpo_students_service.get_student_detail(db, student_id)


@router.put("/{student_id}", response_model=StudentOut)
def update_student(
    student_id: int,
    payload: StudentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_tpo),
) -> StudentOut:
    return tpo_students_service.update_student(db, student_id, payload, current_user)


@router.get("/{student_id}/applications", response_model=list[ApplicationRowOut])
def get_student_applications(
    student_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_tpo),
) -> list[ApplicationRowOut]:
    return tpo_students_service.list_student_applications(db, student_id)
