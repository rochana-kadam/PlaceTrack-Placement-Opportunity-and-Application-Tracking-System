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


def test_forgot_and_reset_password_flow(client: TestClient, db_session) -> None:
    from sqlalchemy import select
    from app.core.security import create_password_reset_token
    from app.models.user import User

    # Unknown email returns same generic 200 (no account enumeration)
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    known = client.post("/api/v1/auth/forgot-password", json={"email": "rahul.sharma@example.com"})
    assert unknown.status_code == 200 and known.status_code == 200
    assert unknown.json()["message"] == known.json()["message"]
    assert "token" not in known.json()

    # Invalid email rejected cleanly
    assert client.post("/api/v1/auth/forgot-password", json={"email": "not-an-email"}).status_code == 422

    user = db_session.scalar(select(User).where(User.email == "rahul.sharma@example.com"))
    token = create_password_reset_token(str(user.id), user.password_hash)

    # Reset token cannot be used as a Bearer access token
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401

    # Invalid token fails
    assert client.post("/api/v1/auth/reset-password", json={"token": "invalid.token.value", "new_password": "NewPassword@123"}).status_code == 400

    # Valid reset succeeds and enables login with the new password
    reset = client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPassword@123"})
    assert reset.status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": "rahul.sharma@example.com", "password": "NewPassword@123"}).status_code == 200

    # Single-use: replaying the same token after password change fails
    assert client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "AnotherPassword@123"}).status_code == 400
