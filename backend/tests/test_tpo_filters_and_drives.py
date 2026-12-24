from datetime import date, timedelta

from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_opportunities_work_mode_filter_isolates_matching_roles(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    create_remote = client.post(
        "/api/v1/tpo/opportunities",
        headers=headers,
        json={
            "company_name": "RemoteFirst Cloud",
            "title": "Platform Intern",
            "job_type": "Internship",
            "work_mode": "Remote",
            "location": "Remote",
            "salary_package": "25,000/month",
            "deadline": (date.today() + timedelta(days=20)).isoformat(),
            "external_link": "https://remotefirst.example.com/jobs/1",
            "status": "Active",
        },
    )
    assert create_remote.status_code == 201

    resp = client.get(
        "/api/v1/tpo/opportunities",
        params={"work_mode": "Remote", "page_size": 50},
        headers=headers,
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert any(item["company_name"] == "RemoteFirst Cloud" for item in items)
    assert all(item["work_mode"] == "Remote" for item in items)


def test_companies_search_and_industry_filters(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    created = client.post(
        "/api/v1/tpo/companies",
        headers=headers,
        json={
            "name": "FinEdge Analytics",
            "industry": "FinTech",
            "website": "https://finedge.example.com",
        },
    )
    assert created.status_code == 201

    filtered = client.get(
        "/api/v1/tpo/companies",
        params={"industry": "FinTech", "search": "FinEdge"},
        headers=headers,
    )
    assert filtered.status_code == 200
    rows = filtered.json()
    assert len(rows) == 1
    assert rows[0]["name"] == "FinEdge Analytics"


def test_drives_upcoming_filter_and_csv_export(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    past_drive = client.post(
        "/api/v1/tpo/drives",
        headers=headers,
        json={
            "company_name": "Past Partner",
            "title": "Completed Orientation",
            "drive_date": (date.today() - timedelta(days=5)).isoformat(),
            "time_label": "09:30 AM",
            "location": "Auditorium",
            "activity_type": "Workshop",
        },
    )
    assert past_drive.status_code == 201

    upcoming = client.get(
        "/api/v1/tpo/drives",
        params={"upcoming_only": True},
        headers=headers,
    )
    assert upcoming.status_code == 200
    assert all(row["title"] != "Completed Orientation" for row in upcoming.json())

    csv_resp = client.get("/api/v1/tpo/drives/export", headers=headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert csv_resp.text.lstrip("\ufeff").splitlines()[0] == "ID,Company,Title,Date,Time,Location,Activity Type"
