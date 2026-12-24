from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_duplicate_company_creation_returns_conflict(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    payload = {
        "name": "UniqueScale Corp",
        "industry": "SaaS",
        "website": "https://uniquescale.example.com",
    }
    assert client.post("/api/v1/tpo/companies", headers=headers, json=payload).status_code == 201
    dup = client.post("/api/v1/tpo/companies", headers=headers, json=payload)
    assert dup.status_code == 409


def test_student_creation_rejects_duplicate_email_or_code(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    dup_code = client.post(
        "/api/v1/tpo/students",
        headers=headers,
        json={
            "name": "Dup Code",
            "email": "fresh.email@example.com",
            "student_code": "STU2026001",
            "course": "MCA",
        },
    )
    assert dup_code.status_code == 409

    dup_email = client.post(
        "/api/v1/tpo/students",
        headers=headers,
        json={
            "name": "Dup Email",
            "email": "rahul.sharma@example.com",
            "student_code": "STU2026999",
            "course": "MCA",
        },
    )
    assert dup_email.status_code == 409


def test_opportunity_validation_rejects_non_https_and_invalid_percentages(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    bad_url = client.post(
        "/api/v1/tpo/opportunities",
        headers=headers,
        json={
            "company_name": "HttpCorp",
            "title": "QA Engineer",
            "deadline": "2026-12-30",
            "external_link": "http://insecure.example.com/jobs",
        },
    )
    assert bad_url.status_code == 422

    bad_pct = client.post(
        "/api/v1/tpo/opportunities",
        headers=headers,
        json={
            "company_name": "BoundsCorp",
            "title": "SDE",
            "deadline": "2026-12-30",
            "min_grad_pct": -5,
        },
    )
    assert bad_pct.status_code == 422
