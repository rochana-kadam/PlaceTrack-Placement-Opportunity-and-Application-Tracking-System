from fastapi.testclient import TestClient

from tests.conftest import login_headers


def test_tpo_login_and_me_success(client: TestClient) -> None:
    headers = login_headers(client, "alex.johnson@example.com", "Admin@123")
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    data = me_resp.json()
    assert data["email"] == "alex.johnson@example.com"
    assert data["role"] == "tpo"


def test_login_invalid_password_returns_401(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "alex.johnson@example.com", "password": "wrong-password"},
    )
    assert resp.status_code == 401


def test_student_blocked_from_tpo_endpoints(client: TestClient) -> None:
    student_headers = login_headers(client, "rahul.sharma@example.com", "Student@123")
    resp = client.get("/api/v1/tpo/dashboard", headers=student_headers)
    assert resp.status_code == 403


def test_unauthenticated_blocked_from_tpo_endpoints(client: TestClient) -> None:
    resp = client.get("/api/v1/tpo/opportunities")
    assert resp.status_code == 401
