from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.coordinator_assets import CoordinatorInterview
from app.models.notification import Notification
from app.models.user import User
from tests.conftest import login_headers


def _coord_headers(client: TestClient) -> dict[str, str]:
    return login_headers(client, "coordinator@placetrack.edu", "Coord@123")


def test_coordinator_role_guards(client: TestClient) -> None:
    # Unauthenticated blocked
    assert client.get("/api/v1/coordinator/dashboard").status_code == 401

    # Student and TPO rejected with 403
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    assert client.get("/api/v1/coordinator/dashboard", headers=stu_headers).status_code == 403
    assert client.get("/api/v1/coordinator/dashboard", headers=tpo_headers).status_code == 403

    # Coordinator blocked from TPO endpoints too
    coord_headers = _coord_headers(client)
    assert client.get("/api/v1/tpo/dashboard", headers=coord_headers).status_code == 403


def test_coordinator_dashboard_opportunities_and_application_review(
    client: TestClient, db_session: Session
) -> None:
    headers = _coord_headers(client)

    dash = client.get("/api/v1/coordinator/dashboard", headers=headers)
    assert dash.status_code == 200
    body = dash.json()
    assert body["profile"]["full_name"] == "Nisha Patil"
    assert body["kpis"]["assigned_opportunities"] >= 5

    opps = client.get("/api/v1/coordinator/opportunities", headers=headers)
    assert opps.status_code == 200
    assigned_ids = {item["id"] for item in opps.json()}
    # Unassigned job #4 (Infosys Draft) must NOT leak to coordinator
    assert 4 not in assigned_ids
    assert client.get("/api/v1/coordinator/opportunities/4", headers=headers).status_code == 404
    assert client.get("/api/v1/coordinator/applications/4", headers=headers).status_code == 404

    # Review assigned application #1 and verify resume PDF + history + student notification
    detail = client.get("/api/v1/coordinator/applications/1", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["student_name"] == "Rahul Sharma"

    review = client.patch(
        "/api/v1/coordinator/applications/1/status",
        headers=headers,
        json={"status": "Offer", "remarks": "Cleared final HR and technical rounds"},
    )
    assert review.status_code == 200
    # Offer maps cleanly to DB Selected status
    assert review.json()["status"] == "Selected"
    assert review.json()["history"][-1]["remarks"] == "Cleared final HR and technical rounds"

    resume = client.get("/api/v1/coordinator/applications/1/resume", headers=headers)
    assert resume.status_code == 200
    assert resume.headers["content-type"] == "application/pdf"
    assert resume.content.startswith(b"%PDF")

    logs = db_session.scalars(select(AuditLog)).all()
    assert any(log.action == "COORDINATOR_REVIEW_APPLICATION" for log in logs)


def test_coordinator_interview_scheduling_reschedule_cancel_and_results(
    client: TestClient,
) -> None:
    headers = _coord_headers(client)

    ws = client.get("/api/v1/coordinator/interviews", headers=headers)
    assert ws.status_code == 200
    pending_ids = {item["application_id"] for item in ws.json()["pending_scheduling"]}
    # Seeded Shortlisted application #2 should be awaiting interview scheduling
    assert 2 in pending_ids

    future_day = (date.today() + timedelta(days=4)).isoformat()
    later_day = (date.today() + timedelta(days=6)).isoformat()

    # Non-shortlisted application #5 (Under Review) rejected with 409
    bad_status = client.post(
        "/api/v1/coordinator/interviews",
        headers=headers,
        json={
            "application_id": 5,
            "interview_round": "Technical Interview",
            "interview_date": future_day,
            "interview_time": "10:30",
            "interview_mode": "Online",
            "meeting_link": "https://meet.example.com/test",
        },
    )
    assert bad_status.status_code == 409

    # Valid interview creation for shortlisted application #2
    created = client.post(
        "/api/v1/coordinator/interviews",
        headers=headers,
        json={
            "application_id": 2,
            "interview_round": "Technical Interview",
            "interview_date": future_day,
            "interview_time": "10:30",
            "interview_mode": "Online",
            "meeting_link": "https://meet.example.com/abc-tech",
        },
    )
    assert created.status_code == 201
    interview_code = created.json()["interview_id"]

    # Duplicate active interview for same application & round blocked with 409
    dup = client.post(
        "/api/v1/coordinator/interviews",
        headers=headers,
        json={
            "application_id": 2,
            "interview_round": "Technical Interview",
            "interview_date": later_day,
            "interview_time": "11:00",
            "interview_mode": "Offline",
            "venue": "Room 101",
        },
    )
    assert dup.status_code == 409

    # Reschedule succeeds and appends history
    resched = client.post(
        f"/api/v1/coordinator/interviews/{interview_code}/reschedule",
        headers=headers,
        json={
            "interview_date": later_day,
            "interview_time": "14:00",
            "interview_mode": "Offline",
            "venue": "Placement Cell Lab 2",
        },
    )
    assert resched.status_code == 200
    assert resched.json()["interview_status"] == "Rescheduled"
    assert len(resched.json()["history"]) == 2

    # Result before scheduled time blocked with 409
    early_result = client.patch(
        f"/api/v1/coordinator/interviews/{interview_code}/result",
        headers=headers,
        json={"attendance": "Attended", "interview_result": "Selected for Next Round"},
    )
    assert early_result.status_code == 409

    # Cancel sets Cancelled and appends history
    cancelled = client.post(
        f"/api/v1/coordinator/interviews/{interview_code}/cancel", headers=headers
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["interview_status"] == "Cancelled"

    # Cancelled interview can be rescheduled cleanly back to Rescheduled
    re_day = (date.today() + timedelta(days=9)).isoformat()
    reopened = client.post(
        f"/api/v1/coordinator/interviews/{interview_code}/reschedule",
        headers=headers,
        json={
            "interview_date": re_day,
            "interview_time": "16:30",
            "interview_mode": "Online",
            "meeting_link": "https://meet.example.com/rescheduled-after-cancel",
        },
    )
    assert reopened.status_code == 200
    assert reopened.json()["interview_status"] == "Rescheduled"
    assert len(reopened.json()["history"]) == 4


def test_coordinator_support_tickets_notifications_and_settings(
    client: TestClient, db_session: Session
) -> None:
    headers = _coord_headers(client)

    sup = client.get("/api/v1/coordinator/support", headers=headers)
    assert sup.status_code == 200
    assert sup.json()["summary"]["total"] >= 3

    # Create new ticket, respond, update status, and escalate to TPO
    created = client.post(
        "/api/v1/coordinator/support",
        headers=headers,
        json={
            "student_id": 1,
            "subject": "Need clarity on bond terms",
            "category": "Application Issues",
            "priority": "High",
            "description": "Could you clarify the service agreement period?",
            "related_application_id": 1,
            "related_opportunity_id": 1,
        },
    )
    assert created.status_code == 201
    tcode = created.json()["ticket_id"]

    replied = client.post(
        f"/api/v1/coordinator/support/{tcode}/responses",
        headers=headers,
        json={"message": "Checking with the hiring partner now."},
    )
    assert replied.status_code == 200
    assert len(replied.json()["messages"]) == 2

    moved = client.patch(
        f"/api/v1/coordinator/support/{tcode}/status",
        headers=headers,
        json={"status": "In Progress"},
    )
    assert moved.status_code == 200
    assert moved.json()["status"] == "In Progress"

    escalated = client.post(
        f"/api/v1/coordinator/support/{tcode}/escalate",
        headers=headers,
        json={"reason": "Requires official TPO bond document verification", "remarks": "Urgent"},
    )
    assert escalated.status_code == 200
    assert escalated.json()["status"] == "Escalated"

    # Confirm TPO received real notification on escalation
    tpo_notifs = db_session.scalars(
        select(Notification).where(Notification.category == "Coordinator Updates")
    ).all()
    assert any(tcode in n.title for n in tpo_notifs)

    # Notifications read & read-all
    notif_list = client.get("/api/v1/coordinator/notifications", headers=headers)
    assert notif_list.status_code == 200
    assert notif_list.json()["unread_count"] >= 1
    first_nid = notif_list.json()["items"][0]["notification_id"]
    assert (
        client.patch(
            f"/api/v1/coordinator/notifications/{first_nid}/read", headers=headers
        ).status_code
        == 200
    )
    read_all = client.patch("/api/v1/coordinator/notifications/read-all", headers=headers)
    assert read_all.status_code == 200
    assert read_all.json()["unread_count"] == 0

    # Profile update, preference toggle, password change, deletion request
    prof = client.patch(
        "/api/v1/coordinator/profile",
        headers=headers,
        json={
            "full_name": "Nisha Patil",
            "contact_number": "9876543299",
            "department": "IMCC Training & Placement Office",
        },
    )
    assert prof.status_code == 200
    assert prof.json()["contact_number"] == "+91 9876543299"

    prefs = client.patch(
        "/api/v1/coordinator/notification-preferences",
        headers=headers,
        json={"preferences": {"studentSupportRequests": False}},
    )
    assert prefs.status_code == 200
    assert prefs.json()["preferences"]["studentSupportRequests"] is False

    pw_res = client.patch(
        "/api/v1/coordinator/password",
        headers=headers,
        json={
            "current_password": "Coord@123",
            "new_password": "CoordNew@123",
            "confirm_password": "CoordNew@123",
        },
    )
    assert pw_res.status_code == 200
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "coordinator@placetrack.edu", "password": "CoordNew@123"},
        ).status_code
        == 200
    )

    del_req = client.post("/api/v1/coordinator/deletion-request", headers=headers)
    assert del_req.status_code == 200
    assert del_req.json()["status"] == "requested"


def test_coordinator_past_interview_result_validation_and_progression(
    client: TestClient, db_session: Session
) -> None:
    headers = _coord_headers(client)
    coord = db_session.scalar(select(User).where(User.email == "coordinator@placetrack.edu"))
    past_iv = CoordinatorInterview(
        interview_code="INT-PAST-100",
        application_id=2,
        coordinator_id=coord.id,
        interview_round="Technical Interview",
        interview_date=date.today() - timedelta(days=2),
        interview_time="10:00",
        interview_mode="Online",
        meeting_link="https://meet.example.com/past-100",
        interview_status="Scheduled",
        attendance="Pending",
        interview_result="Pending",
    )
    db_session.add(past_iv)
    db_session.commit()

    # Absent + Selected for Next Round must fail 422
    bad = client.patch(
        "/api/v1/coordinator/interviews/INT-PAST-100/result",
        headers=headers,
        json={"attendance": "Absent", "interview_result": "Selected for Next Round"},
    )
    assert bad.status_code == 422

    # Valid Attended + Selected for Next Round completes interview & advances application
    ok = client.patch(
        "/api/v1/coordinator/interviews/INT-PAST-100/result",
        headers=headers,
        json={
            "attendance": "Attended",
            "interview_result": "Selected for Next Round",
            "remarks": "Clean system design answers",
        },
    )
    assert ok.status_code == 200
    assert ok.json()["interview_status"] == "Completed"
    app_detail = client.get("/api/v1/coordinator/applications/2", headers=headers)
    assert app_detail.json()["status"] == "Interview"


def test_tpo_assigns_coordinator_and_student_notifications_link_correctly(
    client: TestClient, db_session: Session
) -> None:
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    coord_headers = _coord_headers(client)
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")

    # Non-TPO callers cannot list or assign coordinators
    assert client.get("/api/v1/tpo/coordinators", headers=coord_headers).status_code == 403
    assert client.get("/api/v1/tpo/coordinators", headers=stu_headers).status_code == 403

    coords_resp = client.get("/api/v1/tpo/coordinators", headers=tpo_headers)
    assert coords_resp.status_code == 200
    coords = coords_resp.json()
    assert len(coords) >= 1
    coord_id = coords[0]["id"]

    # Reject non-coordinator user ID with 422
    bad_assign = client.put(
        "/api/v1/tpo/opportunities/4/coordinators",
        headers=tpo_headers,
        json={"coordinator_ids": [999999]},
    )
    assert bad_assign.status_code == 422

    # Assign previously unassigned opportunity #4 to coordinator
    assign_resp = client.put(
        "/api/v1/tpo/opportunities/4/coordinators",
        headers=tpo_headers,
        json={"coordinator_ids": [coord_id]},
    )
    assert assign_resp.status_code == 200
    assert [c["id"] for c in assign_resp.json()] == [coord_id]

    # TPO opportunity detail reflects assigned_coordinator_ids
    opp_detail = client.get("/api/v1/tpo/opportunities/4", headers=tpo_headers)
    assert opp_detail.status_code == 200
    assert coord_id in opp_detail.json()["assigned_coordinator_ids"]

    # Coordinator now sees opportunity #4 and received notification
    coord_opps = client.get("/api/v1/coordinator/opportunities", headers=coord_headers)
    assert 4 in {o["id"] for o in coord_opps.json()}
    coord_notifs = db_session.scalars(
        select(Notification).where(
            Notification.user_id == coord_id,
            Notification.category == "assignedOpportunities",
        )
    ).all()
    assert any("opportunity/4" in (n.action_target or "") or "opportunities/4" in (n.action_target or "") for n in coord_notifs)

    # Clear assignment removes visibility again
    clear_resp = client.put(
        "/api/v1/tpo/opportunities/4/coordinators",
        headers=tpo_headers,
        json={"coordinator_ids": []},
    )
    assert clear_resp.status_code == 200
    assert clear_resp.json() == []
    assert 4 not in {
        o["id"]
        for o in client.get("/api/v1/coordinator/opportunities", headers=coord_headers).json()
    }

    # Verify interview notifications link to student-interviews.html
    future_day = (date.today() + timedelta(days=5)).isoformat()
    later_day = (date.today() + timedelta(days=7)).isoformat()
    iv_resp = client.post(
        "/api/v1/coordinator/interviews",
        headers=coord_headers,
        json={
            "application_id": 2,
            "interview_round": "HR Interview",
            "interview_date": future_day,
            "interview_time": "11:00",
            "interview_mode": "Online",
            "meeting_link": "https://meet.example.com/hr-notify",
        },
    )
    assert iv_resp.status_code == 201
    iv_code = iv_resp.json()["interview_id"]
    client.post(
        f"/api/v1/coordinator/interviews/{iv_code}/reschedule",
        headers=coord_headers,
        json={
            "interview_date": later_day,
            "interview_time": "15:00",
            "interview_mode": "Offline",
            "venue": "Seminar Hall",
        },
    )
    client.post(
        f"/api/v1/coordinator/interviews/{iv_code}/cancel",
        headers=coord_headers,
    )
    iv_notifs = db_session.scalars(
        select(Notification).where(Notification.category == "Interview Reminders")
    ).all()
    assert len(iv_notifs) >= 3
    assert all(n.action_target == "student-interviews.html" for n in iv_notifs)

    # Verify coordinator support reply and status change notify the student
    sup_create = client.post(
        "/api/v1/coordinator/support",
        headers=coord_headers,
        json={
            "student_id": 1,
            "subject": "Resume upload question",
            "category": "General Queries",
            "priority": "Low",
            "description": "Which PDF size limit applies?",
        },
    )
    assert sup_create.status_code == 201
    tcode = sup_create.json()["ticket_id"]

    assert (
        client.post(
            f"/api/v1/coordinator/support/{tcode}/responses",
            headers=coord_headers,
            json={"message": "Up to 5 MiB PDF is supported."},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/coordinator/support/{tcode}/status",
            headers=coord_headers,
            json={"status": "Resolved"},
        ).status_code
        == 200
    )
    sup_notifs = db_session.scalars(
        select(Notification).where(Notification.category == "Support Updates")
    ).all()
    assert any("Support reply" in n.title and tcode in n.title and n.action_target == "student-support.html" for n in sup_notifs)
    assert any("Resolved" in n.title and tcode in n.title and n.action_target == "student-support.html" for n in sup_notifs)
