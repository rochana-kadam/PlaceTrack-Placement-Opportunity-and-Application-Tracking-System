from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from tests.conftest import login_headers


def test_coordinator_support_escalation_updates_ticket_and_notifies_tpo(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    tickets = client.get("/api/v1/coordinator/support", headers=coord_headers).json()["tickets"]
    open_ticket = next(t for t in tickets if t["status"] not in {"Resolved", "Closed", "Escalated"})

    esc = client.post(
        f"/api/v1/coordinator/support/{open_ticket['ticket_id']}/escalate",
        headers=coord_headers,
        json={"reason": "Student backlog document verification required", "remarks": "Please confirm academic waiver"},
    )
    assert esc.status_code == 200
    assert esc.json()["status"] == "Escalated"

    tpo_notifs = client.get("/api/v1/tpo/notifications", headers=tpo_headers).json()["items"]
    assert any(open_ticket["ticket_id"] in n["title"] for n in tpo_notifs)


def test_coordinator_profile_rejects_invalid_mobile_and_accepts_valid(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")

    bad_phone = client.patch(
        "/api/v1/coordinator/profile",
        headers=coord_headers,
        json={"full_name": "Nisha Patil", "contact_number": "12345", "department": "Training & Placement"},
    )
    assert bad_phone.status_code == 422

    ok_phone = client.patch(
        "/api/v1/coordinator/profile",
        headers=coord_headers,
        json={"full_name": "Nisha Patil", "contact_number": "9876543210", "department": "MCA Cell"},
    )
    assert ok_phone.status_code == 200
    assert ok_phone.json()["contact_number"] == "+91 9876543210"
    assert ok_phone.json()["department"] == "MCA Cell"


def test_coordinator_interview_requires_shortlisted_stage(
    client: TestClient, db_session: Session
) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    apps = client.get("/api/v1/coordinator/applications", headers=coord_headers).json()
    non_shortlisted = next((a for a in apps if a["status"] == "Applied"), None)
    if non_shortlisted is None:
        return

    resp = client.post(
        "/api/v1/coordinator/interviews",
        headers=coord_headers,
        json={
            "application_id": non_shortlisted["application_id"],
            "interview_round": "Technical Round",
            "interview_date": (date.today() + timedelta(days=5)).isoformat(),
            "interview_time": "10:30",
            "interview_mode": "Online",
            "meeting_link": "https://meet.example.com/test",
        },
    )
    assert resp.status_code == 409
