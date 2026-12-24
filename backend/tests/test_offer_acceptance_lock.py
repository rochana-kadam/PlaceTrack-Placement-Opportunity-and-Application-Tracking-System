from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.job import JobOpportunity
from app.models.student_profile import StudentProfile
from tests.conftest import login_headers


def _create_open_job(db_session: Session, company_id: int, company_name: str, title: str) -> JobOpportunity:
    job = JobOpportunity(
        company_id=company_id,
        company_name=company_name,
        title=title,
        description="Open campus opportunity",
        job_type="Full-time",
        work_mode="On-site",
        location="Pune",
        salary_package="6.5 LPA",
        deadline=date.today() + timedelta(days=20),
        status="Active",
        min_10th_pct=50.0,
        min_12th_pct=50.0,
        min_grad_pct=50.0,
        eligible_courses=["MCA", "BCA", "BBA(CA)"],
        is_verified=True,
    )
    db_session.add(job)
    db_session.commit()
    db_session.refresh(job)
    return job


def test_placed_student_without_offer_accepted_can_still_apply(
    client: TestClient, db_session: Session
) -> None:
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")

    rahul = db_session.scalar(
        select(StudentProfile).where(StudentProfile.student_code == "STU2026001")
    )
    assert rahul is not None

    first_app = db_session.scalar(
        select(Application).where(Application.student_id == rahul.id).order_by(Application.id.asc())
    )
    assert first_app is not None

    # Marking Selected sets Placed, but does NOT lock is_eligible
    sel = client.patch(
        f"/api/v1/tpo/applications/{first_app.id}/status",
        headers=tpo_headers,
        json={"status": "Selected", "remarks": "Initial placement offer"},
    )
    assert sel.status_code == 200
    db_session.refresh(rahul)
    assert rahul.placement_status == "Placed"
    assert rahul.is_eligible is True

    next_job = _create_open_job(db_session, first_app.job.company_id, "Dream Corp", "Associate SDE")
    apply_next = client.post(
        "/api/v1/student/applications",
        headers=stu_headers,
        json={"opportunity_id": next_job.id},
    )
    assert apply_next.status_code == 201


def test_offer_accepted_blocks_future_applications_and_sync_preserves_lock(
    client: TestClient, db_session: Session
) -> None:
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")

    rahul = db_session.scalar(
        select(StudentProfile).where(StudentProfile.student_code == "STU2026001")
    )
    first_app = db_session.scalar(
        select(Application).where(Application.student_id == rahul.id).order_by(Application.id.asc())
    )

    acc = client.patch(
        f"/api/v1/tpo/applications/{first_app.id}/status",
        headers=tpo_headers,
        json={"status": "Offer Accepted", "remarks": "Signed offer letter verified"},
    )
    assert acc.status_code == 200
    db_session.refresh(rahul)
    assert rahul.placement_status == "Placed"
    assert rahul.is_eligible is False

    # Batch eligibility sync must NOT override an accepted offer lock
    sync_resp = client.post("/api/v1/tpo/students/recalculate-eligibility", headers=tpo_headers)
    assert sync_resp.status_code == 200
    db_session.refresh(rahul)
    assert rahul.is_eligible is False

    # Student portal blocks new applications cleanly
    next_job = _create_open_job(db_session, first_app.job.company_id, "Future Corp", "Backend Engineer")
    opps = client.get("/api/v1/student/opportunities", headers=stu_headers).json()
    matched_opp = next(o for o in opps if o["id"] == next_job.id)
    assert matched_opp["eligible"] is False

    blocked = client.post(
        "/api/v1/student/applications",
        headers=stu_headers,
        json={"opportunity_id": next_job.id},
    )
    assert blocked.status_code == 403


def test_offer_declined_keeps_student_eligible_and_reverts_placed(
    client: TestClient, db_session: Session
) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    stu_headers = login_headers(client, "sneha.kulkarni@example.com", "Student@123")

    coord_apps = client.get("/api/v1/coordinator/applications", headers=coord_headers).json()
    sneha_app = next(a for a in coord_apps if a["student_code"] == "STU2026005")

    # Coordinator issues Offer -> student stays eligible; then marks Offer Accepted -> locked
    assert client.patch(
        f"/api/v1/coordinator/applications/{sneha_app['id']}/status",
        headers=coord_headers,
        json={"status": "Offer", "remarks": "Cleared final interview"},
    ).status_code == 200
    assert client.patch(
        f"/api/v1/coordinator/applications/{sneha_app['id']}/status",
        headers=coord_headers,
        json={"status": "Offer Accepted", "remarks": "Accepted offer initially"},
    ).status_code == 200

    sneha = db_session.scalar(
        select(StudentProfile).where(StudentProfile.student_code == "STU2026005")
    )
    assert sneha.is_eligible is False

    # Student declines offer (recorded by Coordinator) -> eligibility restored and Placed cleared
    dec = client.patch(
        f"/api/v1/coordinator/applications/{sneha_app['id']}/status",
        headers=coord_headers,
        json={"status": "Offer Declined", "remarks": "Student opted out before joining"},
    )
    assert dec.status_code == 200
    db_session.refresh(sneha)
    assert sneha.placement_status == "Not Placed"
    assert sneha.placed_company is None
    assert sneha.is_eligible is True

    app_row = db_session.get(Application, sneha_app["id"])
    next_job = _create_open_job(db_session, app_row.job.company_id, "OpenTech", "Python Developer")
    can_apply = client.post(
        "/api/v1/student/applications",
        headers=stu_headers,
        json={"opportunity_id": next_job.id},
    )
    assert can_apply.status_code == 201


def test_multi_offer_decline_keeps_placed_status_from_remaining_selected_offer(
    client: TestClient, db_session: Session
) -> None:
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    stu_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")

    rahul = db_session.scalar(
        select(StudentProfile).where(StudentProfile.student_code == "STU2026001")
    )
    apps = db_session.scalars(
        select(Application).where(Application.student_id == rahul.id).order_by(Application.id.asc()).limit(2)
    ).all()
    if len(apps) < 2:
        job_extra = _create_open_job(db_session, apps[0].job.company_id, "SecondOffer Co", "QA Engineer")
        extra_app = client.post(
            "/api/v1/student/applications",
            headers=stu_headers,
            json={"opportunity_id": job_extra.id},
        ).json()
        second_app_id = extra_app["id"]
    else:
        second_app_id = apps[1].id

    assert client.patch(
        f"/api/v1/tpo/applications/{apps[0].id}/status",
        headers=tpo_headers,
        json={"status": "Selected", "remarks": "First offer"},
    ).status_code == 200
    assert client.patch(
        f"/api/v1/tpo/applications/{second_app_id}/status",
        headers=tpo_headers,
        json={"status": "Selected", "remarks": "Second offer"},
    ).status_code == 200

    # Declining the second offer preserves Placed from first Selected offer and stays Eligible
    assert client.patch(
        f"/api/v1/tpo/applications/{second_app_id}/status",
        headers=tpo_headers,
        json={"status": "Offer Declined", "remarks": "Chose to evaluate first offer"},
    ).status_code == 200
    db_session.refresh(rahul)
    assert rahul.placement_status == "Placed"
    assert rahul.is_eligible is True


def test_student_dashboard_counts_offer_accepted_and_coordinator_declined_is_terminal(
    client: TestClient, db_session: Session
) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    stu_headers = login_headers(client, "sneha.kulkarni@example.com", "Student@123")

    coord_apps = client.get("/api/v1/coordinator/applications", headers=coord_headers).json()
    sneha_app = next(a for a in coord_apps if a["student_code"] == "STU2026005")

    assert client.patch(
        f"/api/v1/coordinator/applications/{sneha_app['id']}/status",
        headers=coord_headers,
        json={"status": "Offer Accepted", "remarks": "Confirmed joining"},
    ).status_code == 200

    dash = client.get("/api/v1/student/dashboard", headers=stu_headers).json()
    assert dash["offers"] >= 1

    # Moving to Offer Declined then attempting backwards transition returns 409
    assert client.patch(
        f"/api/v1/coordinator/applications/{sneha_app['id']}/status",
        headers=coord_headers,
        json={"status": "Offer Declined", "remarks": "Withdrew acceptance"},
    ).status_code == 200
    backwards = client.patch(
        f"/api/v1/coordinator/applications/{sneha_app['id']}/status",
        headers=coord_headers,
        json={"status": "Offer Accepted", "remarks": "Invalid reversal"},
    )
    assert backwards.status_code == 409
