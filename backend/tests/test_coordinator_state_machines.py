from datetime import date, timedelta

from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_coordinator_duplicate_active_interview_is_blocked(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    pending = client.get("/api/v1/coordinator/applications/pending-scheduling", headers=coord_headers).json()
    if not pending:
        return
    target_app_id = pending[0]["application_id"]
    payload = {
        "application_id": target_app_id,
        "interview_round": "Technical Interview",
        "interview_date": (date.today() + timedelta(days=4)).isoformat(),
        "interview_time": "10:00",
        "interview_mode": "Online",
        "meeting_link": "https://meet.example.com/tech-1",
    }
    first = client.post("/api/v1/coordinator/interviews", headers=coord_headers, json=payload)
    assert first.status_code == 201

    duplicate = client.post("/api/v1/coordinator/interviews", headers=coord_headers, json=payload)
    assert duplicate.status_code == 409


def test_coordinator_notification_preferences_roundtrip(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    resp = client.patch(
        "/api/v1/coordinator/notification-preferences",
        headers=coord_headers,
        json={
            "preferences": {
                "assignedOpportunities": True,
                "newStudentApplications": False,
                "interviewScheduling": True,
                "studentSupportRequests": True,
            }
        },
    )
    assert resp.status_code == 200
    assert resp.json()["preferences"]["newStudentApplications"] is False

    fetched = client.get("/api/v1/coordinator/notification-preferences", headers=coord_headers)
    assert fetched.status_code == 200
    assert fetched.json()["preferences"]["newStudentApplications"] is False


def test_coordinator_cancel_interview_updates_status_and_blocks_repeat_cancel(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    pending = client.get("/api/v1/coordinator/applications/pending-scheduling", headers=coord_headers).json()
    if not pending:
        return

    created = client.post(
        "/api/v1/coordinator/interviews",
        headers=coord_headers,
        json={
            "application_id": pending[0]["application_id"],
            "interview_round": "HR Interview",
            "interview_date": (date.today() + timedelta(days=6)).isoformat(),
            "interview_time": "14:00",
            "interview_mode": "Offline",
            "venue": "Seminar Hall B",
        },
    )
    assert created.status_code == 201
    iv_id = created.json()["interview_id"]

    cancelled = client.post(f"/api/v1/coordinator/interviews/{iv_id}/cancel", headers=coord_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["interview_status"] == "Cancelled"

    repeat_cancel = client.post(f"/api/v1/coordinator/interviews/{iv_id}/cancel", headers=coord_headers)
    assert repeat_cancel.status_code == 409
