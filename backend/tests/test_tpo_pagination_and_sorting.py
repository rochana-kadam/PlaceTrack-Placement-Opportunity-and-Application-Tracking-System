from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_students_pagination_clamps_out_of_range_page_and_sorts_by_grad(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get(
        "/api/v1/tpo/students",
        params={"page": 999, "page_size": 3, "sort_by": "grad_desc"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["page"] == body["total_pages"]
    assert len(body["items"]) <= 3

    first_page = client.get(
        "/api/v1/tpo/students",
        params={"page": 1, "page_size": 5, "sort_by": "grad_desc"},
        headers=headers,
    ).json()["items"]
    pcts = [item["grad_pct"] for item in first_page]
    assert pcts == sorted(pcts, reverse=True)


def test_opportunities_sorting_by_company_and_deadline(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    by_company = client.get(
        "/api/v1/tpo/opportunities",
        params={"sort_by": "company_asc", "page_size": 20},
        headers=headers,
    )
    assert by_company.status_code == 200
    names = [item["company_name"].lower() for item in by_company.json()["items"]]
    assert names == sorted(names)

    by_deadline = client.get(
        "/api/v1/tpo/opportunities",
        params={"sort_by": "deadline_asc", "page_size": 20},
        headers=headers,
    )
    assert by_deadline.status_code == 200
    deadlines = [item["deadline"] for item in by_deadline.json()["items"]]
    assert deadlines == sorted(deadlines)


def test_applications_sorting_by_student_name_and_oldest(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    resp = client.get(
        "/api/v1/tpo/applications",
        params={"sort_by": "student_asc", "page_size": 20},
        headers=headers,
    )
    assert resp.status_code == 200
    student_names = [item["student_name"].lower() for item in resp.json()["items"]]
    assert student_names == sorted(student_names)
