from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_update_student_academics_and_missing_404(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    list_resp = client.get("/api/v1/tpo/students", headers=headers).json()
    first_id = list_resp["items"][0]["id"]

    updated = client.put(
        f"/api/v1/tpo/students/{first_id}",
        headers=headers,
        json={
            "grad_pct": 89.5,
            "placement_status": "Placed",
            "placed_company": "Updated Partner Ltd",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["grad_pct"] == 89.5
    assert updated.json()["placed_company"] == "Updated Partner Ltd"

    missing = client.get("/api/v1/tpo/students/999999", headers=headers)
    assert missing.status_code == 404


def test_tpo_toggle_student_eligibility_logs_notification(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    students = client.get("/api/v1/tpo/students", params={"page_size": 10}, headers=headers).json()["items"]
    eligible_stu = next(s for s in students if s["is_eligible"])

    toggled = client.put(
        f"/api/v1/tpo/students/{eligible_stu['id']}",
        headers=headers,
        json={"is_eligible": False},
    )
    assert toggled.status_code == 200
    assert toggled.json()["is_eligible"] is False

    notifs = client.get("/api/v1/tpo/notifications", headers=headers).json()["items"]
    assert any("Eligibility Updated" in n["title"] for n in notifs)
