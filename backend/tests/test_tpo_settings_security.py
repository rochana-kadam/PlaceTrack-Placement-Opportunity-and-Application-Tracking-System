from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from tests.conftest import login_headers


def test_tpo_settings_profile_and_preferences_persist(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    prof_resp = client.put(
        "/api/v1/tpo/settings/profile",
        headers=headers,
        json={
            "name": "Alex R. Johnson",
            "contact_number": "+91 9823098230",
            "institution": "DES IMCC Pune",
        },
    )
    assert prof_resp.status_code == 200
    assert prof_resp.json()["name"] == "Alex R. Johnson"
    assert prof_resp.json()["institution"] == "DES IMCC Pune"

    pref_resp = client.put(
        "/api/v1/tpo/settings/preferences",
        headers=headers,
        json={
            "notification_preferences": {
                "new_student_applications": True,
                "coordinator_status_updates": False,
                "new_opportunity_activity": True,
                "upcoming_deadlines": True,
                "student_account_restrictions": True,
                "important_announcements": True,
            },
            "admin_preferences": {
                "default_academic_year": "2026–2027",
                "default_application_view": "Pending Review",
                "records_per_page": 25,
            },
        },
    )
    assert pref_resp.status_code == 200
    assert pref_resp.json()["admin_preferences"]["records_per_page"] == 25
    assert pref_resp.json()["notification_preferences"]["coordinator_status_updates"] is False


def test_tpo_password_change_validation_and_relogin(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    bad_curr = client.put(
        "/api/v1/tpo/settings/password",
        headers=headers,
        json={
            "current_password": "WrongPassword",
            "new_password": "NewAdmin@123",
            "confirm_password": "NewAdmin@123",
        },
    )
    assert bad_curr.status_code == 400

    mismatch = client.put(
        "/api/v1/tpo/settings/password",
        headers=headers,
        json={
            "current_password": "Admin@123",
            "new_password": "NewAdmin@123",
            "confirm_password": "Different@123",
        },
    )
    assert mismatch.status_code == 400

    ok = client.put(
        "/api/v1/tpo/settings/password",
        headers=headers,
        json={
            "current_password": "Admin@123",
            "new_password": "NewAdmin@123",
            "confirm_password": "NewAdmin@123",
        },
    )
    assert ok.status_code == 200
    new_headers = login_headers(client, "alex.johnson@example.com", "NewAdmin@123")
    assert client.get("/api/v1/auth/me", headers=new_headers).status_code == 200


def test_tpo_deletion_request_writes_audit_log(
    client: TestClient, db_session: Session
) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.post("/api/v1/tpo/settings/deletion-request", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["deletion_requested"] is True

    audit = db_session.scalar(
        select(AuditLog).where(AuditLog.action == "REQUEST_ACCOUNT_DELETION")
    )
    assert audit is not None
