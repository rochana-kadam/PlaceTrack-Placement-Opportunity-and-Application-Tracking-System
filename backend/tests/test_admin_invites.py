from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import logging

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.cli import bootstrap_admin as bootstrap_cli
from app.core.database import Base, get_db
from app.core.rate_limit import invite_accept_limiter, invite_verify_limiter
from app.core.security import hash_invite_token, hash_password
from app.main import app
from app.models.admin_assets import RoleInvite, StaffProfile
from app.models.audit_log import AuditLog
from app.models.notification import Notification
from app.models.user import ROLE_ADMIN, User
from app.services import admin_invite_service
from tests.conftest import login_headers


def _create_admin(db_session: Session, email: str = "sysadmin@placetrack.edu", password: str = "AdminRoot@123") -> User:
    admin = User(
        name="System Admin",
        email=email,
        password_hash=hash_password(password),
        role=ROLE_ADMIN,
        institution="PlaceTrack HQ",
        is_active=True,
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


def _reset_limiters() -> None:
    invite_verify_limiter.reset()
    invite_accept_limiter.reset()


def test_admin_rbac_blocks_unauthenticated_and_other_roles(client: TestClient, db_session: Session) -> None:
    _create_admin(db_session)
    stu_h = login_headers(client, "rahul.sharma@example.com", "Student@123")
    tpo_h = login_headers(client, "alex.johnson@example.com", "Admin@123")
    coord_h = login_headers(client, "coordinator@placetrack.edu", "Coord@123")
    admin_h = login_headers(client, "sysadmin@placetrack.edu", "AdminRoot@123")

    # Unauthenticated -> 401
    assert client.get("/api/v1/admin/dashboard").status_code == 401
    assert client.get("/api/v1/admin/invites").status_code == 401
    assert client.post("/api/v1/admin/invites", json={"email": "x@y.edu", "target_role": "TPO"}).status_code == 401

    # Student, TPO, Coordinator -> 403
    for hdrs in (stu_h, tpo_h, coord_h):
        assert client.get("/api/v1/admin/dashboard", headers=hdrs).status_code == 403
        assert client.get("/api/v1/admin/invites", headers=hdrs).status_code == 403
        assert client.post(
            "/api/v1/admin/invites",
            headers=hdrs,
            json={"email": "newstaff@placetrack.edu", "target_role": "TPO"},
        ).status_code == 403
        assert client.get("/api/v1/admin/staff", headers=hdrs).status_code == 403

    # Admin -> 200
    dash = client.get("/api/v1/admin/dashboard", headers=admin_h)
    assert dash.status_code == 200
    kpis = dash.json()["kpis"]
    assert kpis["total_students"] >= 10
    assert kpis["total_tpos"] >= 2
    assert kpis["total_coordinators"] >= 1

    # Admin settings displays System Administrator
    settings_resp = client.get("/api/v1/admin/settings", headers=admin_h)
    assert settings_resp.status_code == 200
    assert settings_resp.json()["role_display"] == "System Administrator"


def test_admin_invite_lifecycle_security_and_honest_email_failure(
    client: TestClient, db_session: Session, monkeypatch, caplog
) -> None:
    _reset_limiters()
    admin = _create_admin(db_session)
    admin_h = login_headers(client, "sysadmin@placetrack.edu", "AdminRoot@123")

    # 1. Validation rejects invalid email and disallowed roles
    assert client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "not-an-email", "target_role": "TPO"},
    ).status_code == 422
    assert client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "hacker@college.edu", "target_role": "ADMIN"},
    ).status_code == 422
    assert client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "stu@college.edu", "target_role": "STUDENT"},
    ).status_code == 422

    # 2. Existing student cannot be invited as staff
    assert client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "rahul.sharma@example.com", "target_role": "TPO"},
    ).status_code == 409

    # 3. Honest email delivery failure (no SMTP configured -> 502, logs do NOT contain raw token)
    caplog.set_level(logging.INFO)
    fail_resp = client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "failedmail@college.edu", "target_role": "TPO", "department": "Placement Cell"},
    )
    assert fail_resp.status_code == 502
    assert "token=" not in caplog.text.lower()
    assert db_session.scalar(
        select(AuditLog).where(AuditLog.action == "INVITE_EMAIL_FAILED")
    ) is not None

    # 4. Successful invite creation captures raw token via SMTP stub only
    captured_tokens: list[str] = []

    def fake_send(**kwargs) -> bool:
        captured_tokens.append(kwargs["invite_token"])
        return True

    monkeypatch.setattr(admin_invite_service, "send_staff_invite_email", fake_send)

    created = client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "New.TPO@College.EDU", "target_role": "TPO", "department": "MCA Cell"},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["email"] == "new.tpo@college.edu"
    assert body["status"] == "PENDING"
    assert body["email_sent"] is True
    assert "token" not in body and "token_hash" not in body
    raw_token = captured_tokens[-1]
    assert raw_token not in str(body)

    # DB stores ONLY SHA-256 hash, never raw token
    invite_row = db_session.get(RoleInvite, body["id"])
    assert invite_row.token_hash == hash_invite_token(raw_token)
    assert invite_row.token_hash != raw_token

    # 5. Verify endpoint returns masked email and does NOT consume the token
    v1 = client.get("/api/v1/invites/verify", params={"token": raw_token})
    v2 = client.get("/api/v1/invites/verify", params={"token": raw_token})
    assert v1.status_code == 200 and v1.json()["valid"] is True
    assert v1.json()["masked_email"] != "new.tpo@college.edu"
    assert v1.json()["target_role"] == "TPO"
    assert v2.json()["valid"] is True

    # Invalid token
    bad_v = client.get("/api/v1/invites/verify", params={"token": "invalid-token-123456"})
    assert bad_v.status_code == 200 and bad_v.json()["valid"] is False and bad_v.json()["status"] == "INVALID"

    # 6. Email mismatch rejected on accept
    mismatch = client.post(
        "/api/v1/invites/accept",
        json={
            "token": raw_token,
            "email": "someoneelse@college.edu",
            "full_name": "Wrong Email",
            "password": "Password@123",
        },
    )
    assert mismatch.status_code == 400

    # 7. Resend generates a brand-new token and invalidates the old one
    resent = client.post(f"/api/v1/admin/invites/{body['id']}/resend", headers=admin_h)
    assert resent.status_code == 200
    new_token = captured_tokens[-1]
    assert new_token != raw_token
    assert client.get("/api/v1/invites/verify", params={"token": raw_token}).json()["valid"] is False
    assert client.get("/api/v1/invites/verify", params={"token": new_token}).json()["valid"] is True

    # 8. Accept succeeds (ignores client-submitted role="admin", enforces DB role "tpo")
    accepted = client.post(
        "/api/v1/invites/accept",
        json={
            "token": new_token,
            "email": "new.tpo@college.edu",
            "full_name": "Dr. Anita Kulkarni",
            "password": "StrongPassword@123",
            "contact_number": "+91 90000 11111",
            "role": "admin",
        },
    )
    assert accepted.status_code == 201
    acc_user = accepted.json()["user"]
    assert acc_user["role"] == "tpo"

    # Staff profile created with unique backend-generated code
    sp = db_session.scalar(select(StaffProfile).where(StaffProfile.user_id == acc_user["id"]))
    assert sp is not None and sp.staff_code.startswith("STF-") and "-TPO-" in sp.staff_code

    # Admin notified & audit logged
    assert db_session.scalar(
        select(Notification).where(Notification.user_id == admin.id, Notification.title == "Staff invitation accepted")
    ) is not None
    assert db_session.scalar(
        select(AuditLog).where(AuditLog.action == "ACCEPT_STAFF_INVITE")
    ) is not None

    # 9. Token reuse blocked
    reuse = client.post(
        "/api/v1/invites/accept",
        json={
            "token": new_token,
            "email": "new.tpo@college.edu",
            "full_name": "Replay Attack",
            "password": "StrongPassword@123",
        },
    )
    assert reuse.status_code == 409
    assert client.get("/api/v1/invites/verify", params={"token": new_token}).json()["status"] == "ACCEPTED"

    # New staff can access TPO endpoints and NOT Admin endpoints
    new_tpo_h = {"Authorization": f"Bearer {accepted.json()['access_token']}"}
    assert client.get("/api/v1/tpo/dashboard", headers=new_tpo_h).status_code == 200
    assert client.get("/api/v1/admin/dashboard", headers=new_tpo_h).status_code == 403

    # 10. Staff management list and deactivate/reactivate
    staff_list = client.get("/api/v1/admin/staff", headers=admin_h)
    assert staff_list.status_code == 200
    assert any(m["email"] == "new.tpo@college.edu" and m["staff_code"] == sp.staff_code for m in staff_list.json())
    deact = client.patch(f"/api/v1/admin/staff/{acc_user['id']}/status", headers=admin_h, json={"is_active": False})
    assert deact.status_code == 200 and deact.json()["is_active"] is False
    react = client.patch(f"/api/v1/admin/staff/{acc_user['id']}/status", headers=admin_h, json={"is_active": True})
    assert react.status_code == 200 and react.json()["is_active"] is True


def test_coordinator_invite_revoke_expiry_filters_and_staff_code_uniqueness(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    _reset_limiters()
    _create_admin(db_session)
    admin_h = login_headers(client, "sysadmin@placetrack.edu", "AdminRoot@123")
    captured: dict[str, str] = {}

    def fake_send(**kwargs) -> bool:
        captured[kwargs["to_email"]] = kwargs["invite_token"]
        return True

    monkeypatch.setattr(admin_invite_service, "send_staff_invite_email", fake_send)

    c1 = client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "coord1@college.edu", "target_role": "PLACEMENT_COORDINATOR", "department": "BCA"},
    )
    c2 = client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "coord2@college.edu", "target_role": "PLACEMENT_COORDINATOR", "department": "MCA"},
    )
    c3 = client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "expired@college.edu", "target_role": "TPO"},
    )
    assert c1.status_code == 201 and c2.status_code == 201 and c3.status_code == 201

    # Revoke c2
    rev = client.post(f"/api/v1/admin/invites/{c2.json()['id']}/revoke", headers=admin_h)
    assert rev.status_code == 200 and rev.json()["status"] == "REVOKED"
    assert client.get("/api/v1/invites/verify", params={"token": captured["coord2@college.edu"]}).json()["status"] == "REVOKED"
    assert client.post(
        "/api/v1/invites/accept",
        json={"token": captured["coord2@college.edu"], "email": "coord2@college.edu", "full_name": "C2", "password": "Password@123"},
    ).status_code == 400

    # Expire c3 manually
    row3 = db_session.get(RoleInvite, c3.json()["id"])
    row3.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
    db_session.commit()
    assert client.get("/api/v1/invites/verify", params={"token": captured["expired@college.edu"]}).json()["status"] == "EXPIRED"
    assert client.post(
        "/api/v1/invites/accept",
        json={"token": captured["expired@college.edu"], "email": "expired@college.edu", "full_name": "Exp", "password": "Password@123"},
    ).status_code == 400

    # Filter & search
    assert len(client.get("/api/v1/admin/invites", headers=admin_h, params={"search": "coord1"}).json()) == 1
    assert len(client.get("/api/v1/admin/invites", headers=admin_h, params={"status": "REVOKED"}).json()) == 1
    assert len(client.get("/api/v1/admin/invites", headers=admin_h, params={"status": "EXPIRED"}).json()) == 1
    assert len(client.get("/api/v1/admin/invites", headers=admin_h, params={"role": "PLACEMENT_COORDINATOR"}).json()) == 2

    # Accept c1 as coordinator + create second coordinator invite to check staff_code uniqueness
    a1 = client.post(
        "/api/v1/invites/accept",
        json={"token": captured["coord1@college.edu"], "email": "coord1@college.edu", "full_name": "Coord One", "password": "Password@123"},
    )
    assert a1.status_code == 201 and a1.json()["user"]["role"] == "coordinator"
    c4 = client.post(
        "/api/v1/admin/invites",
        headers=admin_h,
        json={"email": "coord4@college.edu", "target_role": "PLACEMENT_COORDINATOR"},
    )
    a4 = client.post(
        "/api/v1/invites/accept",
        json={"token": captured["coord4@college.edu"], "email": "coord4@college.edu", "full_name": "Coord Four", "password": "Password@123"},
    )
    assert a4.status_code == 201
    codes = {sp.staff_code for sp in db_session.scalars(select(StaffProfile)).all()}
    assert len(codes) == 2


def test_concurrent_invite_acceptance_allows_only_one(monkeypatch) -> None:
    _reset_limiters()
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_db():
        with TestingSession() as db:
            yield db

    captured: list[str] = []
    monkeypatch.setattr(
        admin_invite_service,
        "send_staff_invite_email",
        lambda **kw: (captured.append(kw["invite_token"]), True)[1],
    )
    app.dependency_overrides[get_db] = override_db
    try:
        with TestingSession() as db:
            _create_admin(db)
        with TestClient(app) as c:
            admin_h = login_headers(c, "sysadmin@placetrack.edu", "AdminRoot@123")
            r = c.post(
                "/api/v1/admin/invites",
                headers=admin_h,
                json={"email": "race@college.edu", "target_role": "TPO"},
            )
            assert r.status_code == 201
            tok = captured[-1]

        def attempt(_):
            with TestClient(app) as tc:
                return tc.post(
                    "/api/v1/invites/accept",
                    json={
                        "token": tok,
                        "email": "race@college.edu",
                        "full_name": "Race User",
                        "password": "Password@123",
                    },
                ).status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(attempt, range(2)))
        assert sorted(statuses) == [201, 409]
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_student_registration_always_assigns_student_and_bootstrap_cli(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    _reset_limiters()
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "fullName": "Safe Student",
            "collegeEmail": "safe.student@college.edu",
            "contactNumber": "9876543210",
            "studentId": "STU2026999",
            "course": "MCA",
            "academicYear": "2026-2027",
            "division": "A",
            "department": "Computer Applications",
            "password": "Password@123",
            "role": "admin",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["role"] == "student"

    # Bootstrap CLI uses caller DB session
    monkeypatch.setattr(bootstrap_cli, "SessionLocal", lambda: _NonClosingSession(db_session))
    assert bootstrap_cli.bootstrap_admin("Bad", "bad-email", "Short1!", dry_run=True) == 1
    assert bootstrap_cli.bootstrap_admin("Good Admin", "boot@college.edu", "ValidStrong@123", dry_run=True) == 0
    assert bootstrap_cli.bootstrap_admin("Good Admin", "boot@college.edu", "ValidStrong@123") == 0
    # Second bootstrap refused
    assert bootstrap_cli.bootstrap_admin("Second Admin", "boot2@college.edu", "ValidStrong@123") == 1

    # Rate limit check on public verify endpoint
    codes = [client.get("/api/v1/invites/verify", params={"token": "x" * 20}).status_code for _ in range(32)]
    assert 429 in codes
    _reset_limiters()


class _NonClosingSession:
    def __init__(self, session: Session) -> None:
        self._session = session

    def __enter__(self) -> Session:
        return self._session

    def __exit__(self, exc_type, exc, tb) -> bool:
        return False
