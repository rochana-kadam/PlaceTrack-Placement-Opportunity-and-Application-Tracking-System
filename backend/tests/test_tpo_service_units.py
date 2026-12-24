from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.company import Company
from app.models.job import JobOpportunity
from app.models.student_profile import StudentProfile
from app.services.tpo_jobs_service import _is_student_eligible
from tests.conftest import login_headers


def _make_profile(**overrides) -> StudentProfile:
    defaults = dict(
        user_id=999,
        student_code="UT001",
        course="MCA",
        tenth_pct=80.0,
        twelfth_pct=78.0,
        grad_pct=75.0,
        backlogs=0,
        is_eligible=True,
    )
    defaults.update(overrides)
    return StudentProfile(**defaults)


def _make_job(**overrides) -> JobOpportunity:
    defaults = dict(
        company_id=1,
        company_name="Acme",
        title="SDE",
        deadline=date.today() + timedelta(days=10),
        min_10th_pct=60.0,
        min_12th_pct=60.0,
        min_grad_pct=65.0,
        eligible_courses=["MCA", "BCA"],
    )
    defaults.update(overrides)
    return JobOpportunity(**defaults)


def test_is_student_eligible_passes_when_all_criteria_met() -> None:
    assert _is_student_eligible(_make_profile(), _make_job()) is True


def test_is_student_eligible_blocks_backlogs_and_ineligible_flag() -> None:
    assert _is_student_eligible(_make_profile(backlogs=1), _make_job()) is False
    assert _is_student_eligible(_make_profile(is_eligible=False), _make_job()) is False


def test_is_student_eligible_checks_percentage_thresholds_and_course() -> None:
    assert _is_student_eligible(_make_profile(tenth_pct=59.9), _make_job()) is False
    assert _is_student_eligible(_make_profile(twelfth_pct=59.9), _make_job()) is False
    assert _is_student_eligible(_make_profile(grad_pct=64.9), _make_job()) is False
    assert _is_student_eligible(_make_profile(course="B.Com"), _make_job()) is False
    assert _is_student_eligible(_make_profile(course="B.Com"), _make_job(eligible_courses=[])) is True


def test_company_update_syncs_linked_opportunity_names(
    client: TestClient, db_session: Session
) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    company = db_session.scalars(select(Company).order_by(Company.id.asc())).first()
    assert company is not None

    resp = client.put(
        f"/api/v1/tpo/companies/{company.id}",
        headers=headers,
        json={
            "name": "Renamed Tech Partner",
            "industry": "Enterprise Software",
            "website": "https://renamed-partner.example.com",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["name"] == "Renamed Tech Partner"

    linked_jobs = db_session.scalars(
        select(JobOpportunity).where(JobOpportunity.company_id == company.id)
    ).all()
    assert len(linked_jobs) >= 1
    assert all(job.company_name == "Renamed Tech Partner" for job in linked_jobs)
