from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_reports_analytics_supports_all_years_scope(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get(
        "/api/v1/tpo/reports/analytics",
        params={"academic_year": "All Years"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["academic_year"] == "All Years"
    assert len(body["work_mode_breakdown"]) >= 3
    total_placed = sum(item["placed_students"] for item in body["course_conversion"])
    assert total_placed >= 1
