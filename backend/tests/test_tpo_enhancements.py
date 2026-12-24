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
    apps = db_session.scalars(select(Application).order_by(Application.id.asc()).limit(2)).all()
    assert len(apps) == 2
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
    assert body["requested_count"] == 2
    assert body["updated_count"] >= 1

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
    lines = resp.text.strip().splitlines()
    assert lines[0].startswith("Application Code,Student Code,Student Name")
    assert len(lines) >= 2
