from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_dashboard_stage_overview_has_all_expected_stages(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get("/api/v1/tpo/dashboard", headers=headers)
    assert resp.status_code == 200
    stages = [item["stage"] for item in resp.json()["stage_overview"]]
    assert stages == ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"]


def test_tpo_reports_export_types_and_year_filter(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    for report_type in ("students", "companies", "applications"):
        csv_resp = client.get(
            f"/api/v1/tpo/reports/export/{report_type}",
            params={"academic_year": "All Years"},
            headers=headers,
        )
        assert csv_resp.status_code == 200
        assert "text/csv" in csv_resp.headers["content-type"]
        assert csv_resp.text.startswith("\ufeff")
        assert len(csv_resp.text.strip().splitlines()) >= 1


def test_tpo_global_search_returns_grouped_hits(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get("/api/v1/tpo/search", params={"q": "TechNova"}, headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["query"] == "TechNova"
    assert len(body["opportunities"]) >= 1


def test_tpo_reports_placed_filter_and_academic_year_wise_summary(client: TestClient, db_session) -> None:
    from app.core.security import hash_password
    from app.models.student_profile import StudentProfile
    from app.models.user import User

    past_user = User(
        name="Kunal Joshi",
        email="kunal.joshi.2025@example.com",
        password_hash=hash_password("Student@123"),
        role="student",
    )
    db_session.add(past_user)
    db_session.flush()
    db_session.add(
        StudentProfile(
            user_id=past_user.id,
            student_code="STU2025099",
            course="MCA",
            academic_year="2025–2026",
            tenth_pct=84.0,
            twelfth_pct=80.0,
            grad_pct=83.0,
            backlogs=0,
            is_eligible=True,
            placement_status="Placed",
            placed_company="TCS",
            placed_month="Jan",
        )
    )
    db_session.commit()

    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    placed_resp = client.get(
        "/api/v1/tpo/reports",
        params={"academic_year": "2026–2027", "placement_status": "Placed"},
        headers=headers,
    )
    assert placed_resp.status_code == 200
    placed_data = placed_resp.json()
    assert placed_data["placement_status"] == "Placed"
    assert len(placed_data["placed_students_list"]) == placed_data["kpis"]["students_placed"]
    assert all(item["placement_status"] == "Placed" for item in placed_data["placed_students_list"])
    assert all(item["academic_year"] == "2026–2027" for item in placed_data["placed_students_list"])

    year_summary = {row["academic_year"]: row for row in placed_data["academic_year_wise"]}
    assert "2026–2027" in year_summary
    assert "2025–2026" in year_summary
    assert "2024–2025" in year_summary
    assert "2023–2024" in year_summary
    assert year_summary["2025–2026"]["placed_students"] >= 2
    assert year_summary["2025–2026"]["total_students"] >= 3

    not_placed_resp = client.get(
        "/api/v1/tpo/reports",
        params={"academic_year": "2026–2027", "placement_status": "Not Placed"},
        headers=headers,
    )
    assert not_placed_resp.status_code == 200
    not_placed_rows = not_placed_resp.json()["placed_students_list"]
    assert len(not_placed_rows) > 0
    assert all(item["placement_status"] != "Placed" for item in not_placed_rows)

    all_years_placed = client.get(
        "/api/v1/tpo/reports",
        params={"academic_year": "All Years", "placement_status": "Placed"},
        headers=headers,
    )
    assert all_years_placed.status_code == 200
    codes = {row["student_code"] for row in all_years_placed.json()["placed_students_list"]}
    assert "STU2025099" in codes

    csv_placed = client.get(
        "/api/v1/tpo/reports/export/students",
        params={"academic_year": "2026–2027", "placement_status": "Placed"},
        headers=headers,
    )
    assert csv_placed.status_code == 200
    lines = csv_placed.text.strip().splitlines()
    assert len(lines) == placed_data["kpis"]["students_placed"] + 1
    assert "Rahul Sharma" not in csv_placed.text
    assert "Priya Patil" in csv_placed.text
