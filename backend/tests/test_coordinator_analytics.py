from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.company import Company
from app.models.job import JobOpportunity
from tests.conftest import login_headers


def test_coordinator_analytics_returns_assignment_scoped_ratios(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    resp = client.get("/api/v1/coordinator/analytics", headers=coord_headers)
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["assigned_opportunities"] >= 1
    assert body["total_applications"] >= 1
    assert 0.0 <= body["shortlist_rate_pct"] <= 100.0
    assert 0.0 <= body["interview_completion_pct"] <= 100.0
    assert isinstance(body["status_breakdown"], list)
    assert isinstance(body["opportunity_breakdown"], list)


def test_coordinator_analytics_and_exports_reject_other_roles(client: TestClient) -> None:
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")

    for hdrs in (tpo_headers, stu_headers):
        assert client.get("/api/v1/coordinator/analytics", headers=hdrs).status_code == 403
        assert client.get("/api/v1/coordinator/applications/export", headers=hdrs).status_code == 403
        assert client.get("/api/v1/coordinator/interviews/export", headers=hdrs).status_code == 403


def test_coordinator_applications_export_csv_scoped_and_filtered(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    resp = client.get(
        "/api/v1/coordinator/applications/export",
        params={"status": "All"},
        headers=coord_headers,
    )
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    lines = resp.text.lstrip("\ufeff").strip().splitlines()
    assert lines[0].startswith("ID,Application Code,Student Code")
    assert len(lines) >= 2


def test_coordinator_interviews_export_csv_headers_and_rows(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    resp = client.get("/api/v1/coordinator/interviews/export", headers=coord_headers)
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    lines = resp.text.lstrip("\ufeff").strip().splitlines()
    assert lines[0].startswith("Interview ID,Application Code,Student")
    assert len(lines) >= 2


def test_coordinator_analytics_excludes_unassigned_opportunities(
    client: TestClient, db_session: Session
) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    before_count = client.get("/api/v1/coordinator/analytics", headers=coord_headers).json()["assigned_opportunities"]

    company = db_session.scalars(select(Company).order_by(Company.id.asc())).first()
    assert company is not None
    unassigned_job = JobOpportunity(
        company_id=company.id,
        company_name="Private Executive Hiring",
        title="Unassigned Principal Role",
        description="Must stay invisible to unassigned coordinators",
        job_type="Full-time",
        work_mode="On-site",
        location="Mumbai",
        salary_package="14 LPA",
        deadline=company.created_at.date(),
        status="Active",
        is_verified=True,
    )
    db_session.add(unassigned_job)
    db_session.commit()

    after_ana = client.get("/api/v1/coordinator/analytics", headers=coord_headers).json()
    assert after_ana["assigned_opportunities"] == before_count
    assert not any("Private Executive Hiring" in item["label"] for item in after_ana["opportunity_breakdown"])
