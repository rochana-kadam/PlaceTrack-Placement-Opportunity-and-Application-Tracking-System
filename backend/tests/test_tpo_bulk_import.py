import pytest
from fastapi.testclient import TestClient

from app.services.tpo_bulk_import_service import (
    build_student_csv_template,
    parse_student_csv_rows,
    validate_student_import_row,
)


def test_parse_student_csv_rows_success() -> None:
    csv_text = (
        "student_code,name,email,course,grad_pct,backlogs,skills\n"
        'PT2026-201,Aarav Deshmukh,aarav@example.com,MCA,78.5,0,"Python; SQL"\n'
    )
    headers, rows = parse_student_csv_rows(csv_text)
    assert "student_code" in headers
    assert len(rows) == 1
    row_num, row_data = rows[0]
    assert row_num == 2
    assert row_data["student_code"] == "PT2026-201"
    assert row_data["skills"] == "Python; SQL"


def test_parse_csv_handles_utf8_bom_and_blank_lines() -> None:
    csv_text = (
        "\ufeffstudent_code,name,email,course\n"
        "\n"
        "PT2026-202,Meera Joshi,meera@example.com,BCA\n"
        "   ,   ,   ,   \n"
    )
    _, rows = parse_student_csv_rows(csv_text)
    assert len(rows) == 1
    assert rows[0][0] == 3
    assert rows[0][1]["name"] == "Meera Joshi"


def test_parse_csv_rejects_empty_and_missing_required_headers() -> None:
    with pytest.raises(ValueError, match="empty"):
        parse_student_csv_rows("   ")

    with pytest.raises(ValueError, match="Missing required CSV columns"):
        parse_student_csv_rows("student_code,name\nPT101,Test User\n")


def test_build_student_csv_template_contains_required_columns() -> None:
    template = build_student_csv_template()
    headers, rows = parse_student_csv_rows(template)
    for required in ("student_code", "name", "email", "course"):
        assert required in headers
    assert len(rows) == 1


def test_validate_row_accepts_valid_entry_and_normalizes_skills() -> None:
    row = {
        "student_code": "PT2026-301",
        "name": "Priya Nair",
        "email": "PRIYA.NAIR@example.com",
        "course": "MCA",
        "tenth_pct": "88.0",
        "twelfth_pct": "84.5",
        "grad_pct": "79.2",
        "backlogs": "0",
        "skills": "Python; FastAPI, SQL",
        "is_eligible": "yes",
    }
    validated, err = validate_student_import_row(2, row, set(), set())
    assert err is None
    assert validated is not None
    assert validated["email"] == "priya.nair@example.com"
    assert validated["skills"] == ["Python", "FastAPI", "SQL"]
    assert validated["is_eligible"] is True


def test_validate_row_rejects_duplicates_and_out_of_range_values() -> None:
    existing_emails = {"taken@example.com"}
    existing_codes = {"stu2026001"}

    _, err_email = validate_student_import_row(
        2,
        {"student_code": "PT999", "name": "A", "email": "taken@example.com", "course": "MCA"},
        existing_emails,
        existing_codes,
    )
    assert err_email and "Duplicate email" in err_email

    _, err_code = validate_student_import_row(
        3,
        {"student_code": "STU2026001", "name": "A", "email": "fresh@example.com", "course": "MCA"},
        existing_emails,
        existing_codes,
    )
    assert err_code and "Duplicate student_code" in err_code

    _, err_pct = validate_student_import_row(
        4,
        {
            "student_code": "PT998",
            "name": "B",
            "email": "b@example.com",
            "course": "BCA",
            "grad_pct": "104",
        },
        existing_emails,
        existing_codes,
    )
    assert err_pct and "between 0 and 100" in err_pct


def test_validate_row_enforces_ineligible_when_backlogs_positive() -> None:
    validated, err = validate_student_import_row(
        2,
        {
            "student_code": "PT2026-309",
            "name": "Karan Patil",
            "email": "karan@example.com",
            "course": "MCA",
            "backlogs": "2",
            "is_eligible": "true",
        },
        set(),
        set(),
    )
    assert err is None
    assert validated is not None
    assert validated["is_eligible"] is False
