from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_dashboard_stage_overview_has_all_expected_stages(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get("/api/v1/tpo/dashboard", headers=headers)
    assert resp.status_code == 200
    stages = [item["stage"] for item in resp.json()["stage_overview"]]
    assert stages == ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"]


def test_tpo_reports_export_types_and_year_filter(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    for report_type in ("students", "companies", "applications"):
        csv_resp = client.get(
            f"/api/v1/tpo/reports/export/{report_type}",
            params={"academic_year": "All Years"},
            headers=headers,
        )
        assert csv_resp.status_code == 200
        assert "text/csv" in csv_resp.headers["content-type"]
        assert csv_resp.text.startswith("\ufeff")
        assert len(csv_resp.text.strip().splitlines()) >= 1


def test_tpo_global_search_returns_grouped_hits(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get("/api/v1/tpo/search", params={"q": "TechNova"}, headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["query"] == "TechNova"
    assert len(body["opportunities"]) >= 1
