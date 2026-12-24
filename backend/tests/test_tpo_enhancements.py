from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.audit_log import AuditLog
from app.models.job import JobOpportunity
from tests.conftest import login_headers


def test_bulk_application_status_updates_selected_records_and_history(
    client: TestClient, db_session: Session
) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    apps = db_session.scalars(
        select(Application)
        .where(Application.status != "Shortlisted")
        .order_by(Application.id.asc())
        .limit(2)
    ).all()
    assert len(apps) >= 1
    target_ids = [a.id for a in apps]

    resp = client.patch(
        "/api/v1/tpo/applications/bulk-status",
        headers=headers,
        json={
            "application_ids": target_ids,
            "status": "Shortlisted",
            "remarks": "Batch shortlist after aptitude evaluation",
        },
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["requested_count"] == len(target_ids)
    assert body["updated_count"] == len(target_ids)

    audit = db_session.scalar(
        select(AuditLog)
        .where(AuditLog.action == "BULK_UPDATE_APPLICATION_STATUS")
        .order_by(AuditLog.id.desc())
    )
    assert audit is not None
    assert "Shortlisted" in audit.details


def test_bulk_application_status_rejects_invalid_stage(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.patch(
        "/api/v1/tpo/applications/bulk-status",
        headers=headers,
        json={"application_ids": [1], "status": "InvalidStage"},
    )
    assert resp.status_code == 422


def test_applications_export_csv_respects_status_filter(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get(
        "/api/v1/tpo/applications/export",
        params={"status": "All"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    lines = resp.text.lstrip("\ufeff").strip().splitlines()
    assert lines[0].startswith("Application Code,Student Code,Student Name")
    assert len(lines) >= 2


def test_close_expired_opportunities_closes_past_deadline_only(
    client: TestClient, db_session: Session
) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    company_id = db_session.scalars(select(JobOpportunity.company_id)).first()
    assert company_id is not None

    past_job = JobOpportunity(
        company_id=company_id,
        company_name="Expired Test Corp",
        title="Legacy Drive Role",
        description="Past deadline test listing",
        job_type="Full-time",
        work_mode="On-site",
        location="Pune",
        salary_package="5 LPA",
        deadline=date.today() - timedelta(days=3),
        status="Active",
        is_verified=True,
    )
    future_job = JobOpportunity(
        company_id=company_id,
        company_name="Active Test Corp",
        title="Future Drive Role",
        description="Future deadline test listing",
        job_type="Internship",
        work_mode="Remote",
        location="Remote",
        salary_package="20,000/month",
        deadline=date.today() + timedelta(days=15),
        status="Active",
        is_verified=True,
    )
    db_session.add_all([past_job, future_job])
    db_session.commit()

    resp = client.post("/api/v1/tpo/opportunities/close-expired", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert past_job.id in body["closed_ids"]
    assert future_job.id not in body["closed_ids"]

    db_session.refresh(past_job)
    db_session.refresh(future_job)
    assert past_job.status == "Closed"
    assert future_job.status == "Active"


def test_opportunities_export_csv_includes_work_mode(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get("/api/v1/tpo/opportunities/export", headers=headers)
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    header_row = resp.text.splitlines()[0]
    assert "Work Mode" in header_row
    assert "Deadline" in header_row


def test_reports_analytics_breakdown_calculates_course_conversion(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get("/api/v1/tpo/reports/analytics", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["full_time_count"] + body["internship_count"] >= 1
    assert any(item["work_mode"] == "On-site" for item in body["work_mode_breakdown"])
    assert len(body["course_conversion"]) >= 1


def test_audit_logs_export_and_deadline_scan_deduplication(
    client: TestClient, db_session: Session
) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    company_id = db_session.scalars(select(JobOpportunity.company_id)).first()
    closing_soon = JobOpportunity(
        company_id=company_id,
        company_name="Deadline Alert Systems",
        title="Associate Developer",
        description="Closing in 3 days",
        job_type="Full-time",
        work_mode="Hybrid",
        location="Pune",
        salary_package="6.5 LPA",
        deadline=date.today() + timedelta(days=3),
        status="Active",
        is_verified=True,
    )
    db_session.add(closing_soon)
    db_session.commit()

    first_scan = client.post(
        "/api/v1/tpo/notifications/scan-deadlines",
        params={"days_ahead": 7},
        headers=headers,
    )
    assert first_scan.status_code == 200
    assert first_scan.json()["alerts_created"] >= 1

    second_scan = client.post(
        "/api/v1/tpo/notifications/scan-deadlines",
        params={"days_ahead": 7},
        headers=headers,
    )
    assert second_scan.status_code == 200
    assert second_scan.json()["alerts_created"] == 0

    audit_csv = client.get("/api/v1/tpo/audit-logs/export", headers=headers)
    assert audit_csv.status_code == 200
    assert "text/csv" in audit_csv.headers["content-type"]
    assert "Timestamp,Actor,Actor Email,Action" in audit_csv.text


def test_tpo_enhancement_routes_block_non_tpo_roles(client: TestClient) -> None:
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")
    for hdrs in (stu_headers,):
        assert client.patch("/api/v1/tpo/applications/bulk-status", headers=hdrs, json={"application_ids": [1], "status": "Shortlisted"}).status_code == 403
        assert client.get("/api/v1/tpo/applications/export", headers=hdrs).status_code == 403
        assert client.post("/api/v1/tpo/opportunities/close-expired", headers=hdrs).status_code == 403
        assert client.get("/api/v1/tpo/reports/analytics", headers=hdrs).status_code == 403
        assert client.post("/api/v1/tpo/notifications/scan-deadlines", headers=hdrs).status_code == 403
        assert client.get("/api/v1/tpo/audit-logs/export", headers=hdrs).status_code == 403
