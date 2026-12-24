from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_coordinator_analytics_returns_assignment_scoped_ratios(client: TestClient) -> None:
    coord_headers = login_headers(client, "nisha.patil@example.com", "Admin@123")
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
    stu_headers = login_headers(client, "rohan.patel@example.com", "Student@123")

    for hdrs in (tpo_headers, stu_headers):
        assert client.get("/api/v1/coordinator/analytics", headers=hdrs).status_code == 403
        assert client.get("/api/v1/coordinator/applications/export", headers=hdrs).status_code == 403
        assert client.get("/api/v1/coordinator/interviews/export", headers=hdrs).status_code == 403
