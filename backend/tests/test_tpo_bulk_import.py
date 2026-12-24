import pytest
from fastapi.testclient import TestClient

from app.services.tpo_bulk_import_service import (
    build_student_csv_template,
    parse_student_csv_rows,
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
