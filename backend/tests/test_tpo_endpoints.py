from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from tests.conftest import login_headers


def test_tpo_dashboard_and_reports(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    dash = client.get("/api/v1/tpo/dashboard", headers=headers)
    assert dash.status_code == 200
    body = dash.json()
    assert body["tpo_first_name"] == "Alex"
    assert body["kpis"]["total_students"] >= 10
    assert len(body["upcoming_activities"]) >= 3

    reports = client.get("/api/v1/tpo/reports", headers=headers)
    assert reports.status_code == 200
    rep_body = reports.json()
    assert rep_body["kpis"]["placement_rate"] > 0
    assert "2026–2027" in rep_body["available_academic_years"]

    csv_resp = client.get("/api/v1/tpo/reports/export/students", headers=headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "STU2026001" in csv_resp.text

    csv_all_resp = client.get(
        "/api/v1/tpo/reports/export/students",
        params={"academic_year": "All Years"},
        headers=headers,
    )
    assert csv_all_resp.status_code == 200
    assert "STU2026001" in csv_all_resp.text


def test_opportunity_validation_create_and_safe_delete(
    client: TestClient, db_session: Session
) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    # Invalid percentage & non-https URL rejected with 422
    bad_resp = client.post(
        "/api/v1/tpo/opportunities",
        headers=headers,
        json={
            "company_name": "TestCorp",
            "title": "Intern",
            "deadline": "2026-12-20",
            "min_10th_pct": 105,
            "external_link": "careers.company",
        },
    )
    assert bad_resp.status_code == 422

    # Valid creation succeeds and logs audit
    create_resp = client.post(
        "/api/v1/tpo/opportunities",
        headers=headers,
        json={
            "company_name": "DataLens Labs",
            "title": "Backend Engineer",
            "description": "FastAPI microservices",
            "job_type": "Full-time",
            "work_mode": "Hybrid",
            "location": "Pune",
            "salary_package": "7 LPA",
            "deadline": "2026-12-25",
            "external_link": "https://example.com/careers",
            "status": "Active",
            "min_10th_pct": 60,
            "min_12th_pct": 60,
            "min_grad_pct": 65,
            "eligible_courses": ["MCA", "BCA"],
            "required_skills": ["Python", "SQL"],
        },
    )
    assert create_resp.status_code == 201
    created_data = create_resp.json()
    created_id = created_data["id"]
    assert created_data["work_mode"] == "Hybrid"
    assert created_data["eligible_count"] >= 1

    opp_list = client.get("/api/v1/tpo/opportunities", headers=headers)
    assert opp_list.status_code == 200
    assert any(item["applicant_count"] >= 1 for item in opp_list.json()["items"])

    elig_resp = client.get(
        f"/api/v1/tpo/opportunities/{created_id}/eligible-students", headers=headers
    )
    assert elig_resp.status_code == 200
    assert len(elig_resp.json()) >= 1

    # Deleting opportunity with active applications (id=1) is blocked with 409
    blocked_del = client.delete("/api/v1/tpo/opportunities/1", headers=headers)
    assert blocked_del.status_code == 409

    # Deleting opportunity with no active applications succeeds
    ok_del = client.delete(f"/api/v1/tpo/opportunities/{created_id}", headers=headers)
    assert ok_del.status_code == 204

    logs = db_session.scalars(select(AuditLog)).all()
    assert any(log.action == "CREATE_OPPORTUNITY" for log in logs)
    assert any(log.action == "DELETE_OPPORTUNITY" for log in logs)


def test_duplicate_drive_blocked(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    payload = {
        "company_name": "TechNova Solutions",
        "title": "Campus Aptitude Drive",
        "drive_date": "2026-12-28",
        "time_label": "10:00 AM",
        "location": "Auditorium",
    }
    first = client.post("/api/v1/tpo/drives", headers=headers, json=payload)
    assert first.status_code == 201
    second = client.post("/api/v1/tpo/drives", headers=headers, json=payload)
    assert second.status_code == 409


def test_application_status_update_creates_history_and_resume_pdf(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    detail_before = client.get("/api/v1/tpo/applications/1", headers=headers)
    assert detail_before.status_code == 200
    initial_hist_len = len(detail_before.json()["history"])

    update_resp = client.patch(
        "/api/v1/tpo/applications/1/status",
        headers=headers,
        json={"status": "Interview", "remarks": "Cleared technical screening"},
    )
    assert update_resp.status_code == 200
    updated = update_resp.json()
    assert updated["status"] == "Interview"
    assert len(updated["history"]) == initial_hist_len + 1
    assert updated["history"][-1]["remarks"] == "Cleared technical screening"

    resume_resp = client.get("/api/v1/tpo/applications/1/resume", headers=headers)
    assert resume_resp.status_code == 200
    assert resume_resp.headers["content-type"] == "application/pdf"
    assert resume_resp.content.startswith(b"%PDF")


def test_students_notifications_and_settings(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    # Add student & block duplicate
    student_payload = {
        "name": "Kabir Joshi",
        "email": "kabir.joshi@example.com",
        "student_code": "STU2026099",
        "course": "MCA",
        "grad_pct": 84.0,
    }
    created = client.post("/api/v1/tpo/students", headers=headers, json=student_payload)
    assert created.status_code == 201
    dup = client.post("/api/v1/tpo/students", headers=headers, json=student_payload)
    assert dup.status_code == 409

    # Notifications mark read
    notifs = client.get("/api/v1/tpo/notifications", headers=headers)
    assert notifs.status_code == 200
    assert notifs.json()["counts"]["unread"] >= 2
    read_all = client.post("/api/v1/tpo/notifications/read-all", headers=headers)
    assert read_all.status_code == 200

    # Settings profile, preferences, deletion request
    prof_upd = client.put(
        "/api/v1/tpo/settings/profile",
        headers=headers,
        json={"name": "Alex Johnson", "contact_number": "+91 98765 00000", "institution": "IMCC Pune"},
    )
    assert prof_upd.status_code == 200
    assert prof_upd.json()["institution"] == "IMCC Pune"

    del_req = client.post("/api/v1/tpo/settings/deletion-request", headers=headers)
    assert del_req.status_code == 200
    assert del_req.json()["deletion_requested"] is True


def test_companies_drives_verify_search_and_audit_logs(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    # Companies CRUD & safe delete when linked
    comp_create = client.post(
        "/api/v1/tpo/companies",
        headers=headers,
        json={"name": "Vertex Cloud", "industry": "Cloud Computing", "website": "https://vertex.example.com"},
    )
    assert comp_create.status_code == 201
    comp_id = comp_create.json()["id"]

    comp_update = client.put(
        f"/api/v1/tpo/companies/{comp_id}",
        headers=headers,
        json={"name": "Vertex Cloud India", "industry": "SaaS", "website": "https://vertex.example.com"},
    )
    assert comp_update.status_code == 200
    assert comp_update.json()["name"] == "Vertex Cloud India"

    comp_list = client.get("/api/v1/tpo/companies", headers=headers)
    assert comp_list.status_code == 200
    assert any(c["name"] == "Vertex Cloud India" for c in comp_list.json())

    comp_del = client.delete(f"/api/v1/tpo/companies/{comp_id}", headers=headers)
    assert comp_del.status_code == 204

    # Drive update and delete
    drive_create = client.post(
        "/api/v1/tpo/drives",
        headers=headers,
        json={
            "company_name": "TechNova Solutions",
            "title": "Pre-Placement Talk",
            "drive_date": "2026-12-29",
            "time_label": "03:00 PM",
            "location": "Auditorium",
        },
    )
    assert drive_create.status_code == 201
    drive_id = drive_create.json()["id"]

    drive_upd = client.put(
        f"/api/v1/tpo/drives/{drive_id}",
        headers=headers,
        json={
            "company_name": "TechNova Solutions",
            "title": "Pre-Placement Talk Updated",
            "drive_date": "2026-12-30",
            "time_label": "04:00 PM",
            "location": "Main Hall",
        },
    )
    assert drive_upd.status_code == 200
    assert drive_upd.json()["location"] == "Main Hall"
    assert client.delete(f"/api/v1/tpo/drives/{drive_id}", headers=headers).status_code == 204

    # Opportunity verify toggle
    ver = client.patch(
        "/api/v1/tpo/opportunities/1/verify",
        headers=headers,
        json={"is_verified": False},
    )
    assert ver.status_code == 200
    assert ver.json()["is_verified"] is False

    # Student update & applications
    st_upd = client.put(
        "/api/v1/tpo/students/1",
        headers=headers,
        json={"is_eligible": False, "grad_pct": 83.5},
    )
    assert st_upd.status_code == 200
    assert st_upd.json()["is_eligible"] is False
    assert st_upd.json()["grad_pct"] == 83.5

    st_apps = client.get("/api/v1/tpo/students/1/applications", headers=headers)
    assert st_apps.status_code == 200
    assert len(st_apps.json()) >= 1

    # Global search & Audit logs
    search_resp = client.get("/api/v1/tpo/search", params={"q": "Rahul"}, headers=headers)
    assert search_resp.status_code == 200
    assert len(search_resp.json()["students"]) >= 1

    audit_resp = client.get("/api/v1/tpo/audit-logs", headers=headers)
    assert audit_resp.status_code == 200
    assert audit_resp.json()["total"] >= 4

    audit_alias_resp = client.get(
        "/api/v1/tpo/audit-logs",
        params={"entity_type": "opportunity"},
        headers=headers,
    )
    assert audit_alias_resp.status_code == 200
    assert audit_alias_resp.json()["total"] >= 1

    stu_list = client.get("/api/v1/tpo/students", headers=headers)
    assert stu_list.status_code == 200
    assert "MCA" in stu_list.json()["courses"]
    assert "2026–2027" in stu_list.json()["academic_years"]

    pending_apps = client.get(
        "/api/v1/tpo/applications",
        params={"status": "Pending Review"},
        headers=headers,
    )
    assert pending_apps.status_code == 200
