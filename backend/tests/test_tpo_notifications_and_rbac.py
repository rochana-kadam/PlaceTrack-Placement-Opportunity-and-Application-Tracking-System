from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_notifications_filtering_and_bulk_read(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")

    unread_resp = client.get(
        "/api/v1/tpo/notifications",
        params={"tab": "unread"},
        headers=headers,
    )
    assert unread_resp.status_code == 200
    items = unread_resp.json()["items"]
    assert all(item["is_read"] is False for item in items)

    if items:
        first_id = items[0]["id"]
        marked = client.patch(f"/api/v1/tpo/notifications/{first_id}/read", headers=headers)
        assert marked.status_code == 200
        assert marked.json()["is_read"] is True

    mark_all = client.post("/api/v1/tpo/notifications/read-all", headers=headers)
    assert mark_all.status_code == 200
    after = client.get("/api/v1/tpo/notifications", params={"tab": "unread"}, headers=headers)
    assert after.json()["counts"]["unread"] == 0


def test_tpo_notification_cross_user_isolation(client: TestClient) -> None:
    tpo_headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")

    coord_notifs = client.get("/api/v1/coordinator/notifications", headers=coord_headers).json()["items"]
    assert coord_notifs
    coord_notif_id = coord_notifs[0]["id"]

    # TPO cannot mark or delete coordinator-owned notification
    assert client.patch(f"/api/v1/tpo/notifications/{coord_notif_id}/read", headers=tpo_headers).status_code == 404
    assert client.delete(f"/api/v1/tpo/notifications/{coord_notif_id}", headers=tpo_headers).status_code == 404


def test_coordinator_blocked_from_all_tpo_routes(client: TestClient) -> None:
    coord_headers = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    assert client.get("/api/v1/tpo/dashboard", headers=coord_headers).status_code == 403
    assert client.get("/api/v1/tpo/students", headers=coord_headers).status_code == 403
    assert client.get("/api/v1/tpo/opportunities", headers=coord_headers).status_code == 403
    assert client.get("/api/v1/tpo/audit-logs", headers=coord_headers).status_code == 403
