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
