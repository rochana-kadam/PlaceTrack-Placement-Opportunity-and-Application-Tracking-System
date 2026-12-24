from app.models.user import User
from app.schemas.bulk_import import BulkStudentImportResult, BulkStudentRowError
from sqlalchemy import select
from sqlalchemy.orm import Session

import csv
import io

REQUIRED_CSV_COLUMNS = ("student_code", "name", "email", "course")
DEFAULT_IMPORT_TEMPLATE = (
    "student_code,name,email,contact_number,course,academic_year,current_semester,"
    "tenth_pct,twelfth_pct,grad_pct,backlogs,skills,is_eligible\n"
    "PT2026-101,Rohan Kulkarni,rohan.kulkarni@example.com,+91 9823011223,MCA,2026–2027,Semester 3,"
    "82.5,79.0,76.4,0,\"Python; SQL; FastAPI\",true\n"
)


def parse_student_csv_rows(csv_text: str) -> tuple[list[str], list[tuple[int, dict[str, str]]]]:
    """Parse uploaded UTF-8 CSV content into normalized (row_number, row_dict) tuples."""
    cleaned = (csv_text or "").lstrip("\ufeff").strip()
    if not cleaned:
        raise ValueError("Uploaded CSV file is empty.")

    reader = csv.DictReader(io.StringIO(cleaned))
    if not reader.fieldnames:
        raise ValueError("CSV header row is missing.")

    normalized_headers = [str(col or "").strip().lower() for col in reader.fieldnames]
    missing = [col for col in REQUIRED_CSV_COLUMNS if col not in normalized_headers]
    if missing:
        raise ValueError(f"Missing required CSV columns: {', '.join(missing)}")

    rows: list[tuple[int, dict[str, str]]] = []
    for idx, raw_row in enumerate(reader, start=2):
        norm_row = {
            str(k or "").strip().lower(): str(v or "").strip()
            for k, v in raw_row.items()
            if k is not None
        }
        if not any(norm_row.values()):
            continue
        rows.append((idx, norm_row))
    return normalized_headers, rows


def _parse_float(value: str, default: float = 0.0) -> float:
    if not value:
        return default
    parsed = float(value)
    if parsed < 0 or parsed > 100:
        raise ValueError(f"Percentage {parsed} must be between 0 and 100.")
    return parsed


def _parse_bool(value: str, default: bool = True) -> bool:
    if not value:
        return default
    low = value.strip().lower()
    if low in {"true", "1", "yes", "y", "eligible"}:
        return True
    if low in {"false", "0", "no", "n", "ineligible"}:
        return False
    raise ValueError(f"Invalid boolean flag '{value}'.")


def validate_student_import_row(
    row_number: int,
    row: dict[str, str],
    existing_emails: set[str],
    existing_codes: set[str],
) -> tuple[dict | None, str | None]:
    """Validate and coerce a single parsed CSV student row."""
    code = row.get("student_code", "").strip()
    name = row.get("name", "").strip()
    email = row.get("email", "").strip().lower()
    course = row.get("course", "").strip()

    if len(code) < 3:
        return None, "student_code must be at least 3 characters."
    if not name:
        return None, "name is required."
    if "@" not in email or "." not in email:
        return None, "valid email address is required."
    if not course:
        return None, "course is required."
    if email in existing_emails:
        return None, f"Duplicate email '{email}' already exists."
    if code.lower() in existing_codes:
        return None, f"Duplicate student_code '{code}' already exists."

    try:
        tenth_pct = _parse_float(row.get("tenth_pct", ""), 0.0)
        twelfth_pct = _parse_float(row.get("twelfth_pct", ""), 0.0)
        grad_pct = _parse_float(row.get("grad_pct", ""), 0.0)
        backlogs = int(row.get("backlogs", "") or 0)
        if backlogs < 0:
            return None, "backlogs cannot be negative."
        is_eligible = _parse_bool(row.get("is_eligible", ""), backlogs == 0)
    except ValueError as exc:
        return None, str(exc)

    skills_raw = row.get("skills", "")
    skills = [
        item.strip()
        for item in skills_raw.replace(";", ",").split(",")
        if item.strip()
    ]

    return {
        "row_number": row_number,
        "student_code": code,
        "name": name,
        "email": email,
        "contact_number": row.get("contact_number", "").strip(),
        "course": course,
        "academic_year": row.get("academic_year", "").strip() or "2026–2027",
        "current_semester": row.get("current_semester", "").strip() or "Semester 1",
        "tenth_pct": tenth_pct,
        "twelfth_pct": twelfth_pct,
        "grad_pct": grad_pct,
        "backlogs": backlogs,
        "skills": skills,
        "is_eligible": is_eligible and backlogs == 0,
    }, None


def build_student_csv_template() -> str:
    """Return a ready-to-fill UTF-8 CSV template for TPO bulk student upload."""
    return DEFAULT_IMPORT_TEMPLATE


def import_students_csv(
    db: Session,
    csv_text: str,
    actor: User,
    default_password: str = "Student@123",
) -> BulkStudentImportResult:
    """Validate and insert multiple student accounts and profiles from CSV content."""
    from app.core.security import hash_password
    from app.models.student_profile import StudentProfile
    from app.models.user import DEFAULT_ADMIN_PREFS, DEFAULT_NOTIFICATION_PREFS, User
    from app.services.audit_service import record_audit_log

    _, parsed_rows = parse_student_csv_rows(csv_text)
    existing_emails = {
        str(e or "").lower()
        for e in db.scalars(select(User.email)).all()
    }
    existing_codes = {
        str(c or "").lower()
        for c in db.scalars(select(StudentProfile.student_code)).all()
    }

    errors: list[BulkStudentRowError] = []
    created_codes: list[str] = []
    pw_hash = hash_password(default_password)

    for row_number, raw_row in parsed_rows:
        validated, err_msg = validate_student_import_row(
            row_number, raw_row, existing_emails, existing_codes
        )
        if err_msg or validated is None:
            errors.append(
                BulkStudentRowError(
                    row_number=row_number,
                    student_code=raw_row.get("student_code", ""),
                    email=raw_row.get("email", ""),
                    reason=err_msg or "Validation failed.",
                )
            )
            continue

        user = User(
            name=validated["name"],
            email=validated["email"],
            password_hash=pw_hash,
            role="student",
            contact_number=validated["contact_number"],
            institution="PlaceTrack College",
            is_active=True,
            notification_preferences=dict(DEFAULT_NOTIFICATION_PREFS),
            admin_preferences=dict(DEFAULT_ADMIN_PREFS),
        )
        db.add(user)
        db.flush()

        profile = StudentProfile(
            user_id=user.id,
            student_code=validated["student_code"],
            course=validated["course"],
            academic_year=validated["academic_year"],
            current_semester=validated["current_semester"],
            tenth_pct=validated["tenth_pct"],
            twelfth_pct=validated["twelfth_pct"],
            grad_pct=validated["grad_pct"],
            backlogs=validated["backlogs"],
            skills=validated["skills"],
            is_eligible=validated["is_eligible"],
            placement_status="Not Placed",
        )
        db.add(profile)
        existing_emails.add(validated["email"])
        existing_codes.add(validated["student_code"].lower())
        created_codes.append(validated["student_code"])

    if created_codes:
        record_audit_log(
            db,
            actor_id=actor.id,
            action="BULK_IMPORT_STUDENTS",
            entity_type="student_profile",
            entity_id=None,
            details=f"Imported {len(created_codes)} students via CSV ({len(errors)} skipped/errors).",
        )
    db.commit()

    return BulkStudentImportResult(
        total_rows=len(parsed_rows),
        created_count=len(created_codes),
        skipped_count=len(errors),
        error_count=len(errors),
        created_codes=created_codes,
        errors=errors,
    )
