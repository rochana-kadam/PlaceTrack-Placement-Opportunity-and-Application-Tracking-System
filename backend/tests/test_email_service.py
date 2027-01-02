import logging

import httpx

from app.core.config import settings
from app.services import email_service


def _clear_email_settings(monkeypatch) -> None:
    monkeypatch.setattr(settings, "brevo_api_key", "")
    monkeypatch.setattr(settings, "resend_api_key", "")
    monkeypatch.setattr(settings, "smtp_host", "")
    monkeypatch.setattr(settings, "smtp_user", "")
    monkeypatch.setattr(settings, "smtp_password", "")
    monkeypatch.setattr(settings, "smtp_from_email", "sender@college.edu")
    monkeypatch.setattr(settings, "email_from_name", "PlaceTrack")
    monkeypatch.setattr(settings, "frontend_base_url", "https://placetrack.vercel.app")


def test_staff_invite_uses_brevo_api_and_never_logs_token(monkeypatch, caplog) -> None:
    _clear_email_settings(monkeypatch)
    monkeypatch.setattr(settings, "brevo_api_key", "xkeysib-test-key")
    captured: dict = {}

    def fake_post(url, *, headers, json, timeout):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        captured["timeout"] = timeout
        return httpx.Response(201, json={"messageId": "<msg-1>"})

    monkeypatch.setattr(httpx, "post", fake_post)
    caplog.set_level(logging.INFO)

    ok = email_service.send_staff_invite_email(
        to_email="coord@college.edu",
        target_role="PLACEMENT_COORDINATOR",
        department="MCA",
        invite_token="super-secret-invite-token-12345",
        expires_at_display="04 Jan 2027, 10:00",
    )

    assert ok is True
    assert captured["url"] == email_service.BREVO_API_URL
    assert captured["headers"]["api-key"] == "xkeysib-test-key"
    assert captured["json"]["sender"] == {"name": "PlaceTrack", "email": "sender@college.edu"}
    assert captured["json"]["to"] == [{"email": "coord@college.edu"}]
    assert "https://placetrack.vercel.app/pages/accept-invite.html?token=super-secret-invite-token-12345" in captured["json"]["textContent"]
    assert "super-secret-invite-token-12345" not in caplog.text


def test_brevo_error_returns_false_without_leaking_token(monkeypatch, caplog) -> None:
    _clear_email_settings(monkeypatch)
    monkeypatch.setattr(settings, "brevo_api_key", "xkeysib-bad-key")
    monkeypatch.setattr(httpx, "post", lambda *a, **kw: httpx.Response(401, json={"message": "unauthorized"}))
    caplog.set_level(logging.INFO)

    ok = email_service.send_staff_invite_email(
        to_email="coord@college.edu",
        target_role="TPO",
        department="Placement Cell",
        invite_token="secret-token-never-log-999",
        expires_at_display="04 Jan 2027, 10:00",
    )

    assert ok is False
    assert "secret-token-never-log-999" not in caplog.text


def test_password_reset_uses_resend_api_when_configured(monkeypatch) -> None:
    _clear_email_settings(monkeypatch)
    monkeypatch.setattr(settings, "resend_api_key", "re_test_key")
    captured: dict = {}

    def fake_post(url, *, headers, json, timeout):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return httpx.Response(200, json={"id": "email_123"})

    monkeypatch.setattr(httpx, "post", fake_post)

    ok = email_service.send_password_reset_email("admin@college.edu", "reset-tok-xyz")

    assert ok is True
    assert captured["url"] == email_service.RESEND_API_URL
    assert captured["headers"]["Authorization"] == "Bearer re_test_key"
    assert captured["json"]["from"] == "PlaceTrack <sender@college.edu>"
    assert captured["json"]["to"] == ["admin@college.edu"]
    assert "https://placetrack.vercel.app/pages/reset-password.html?token=reset-tok-xyz" in captured["json"]["text"]


def test_unconfigured_email_provider_logs_local_reset_only(monkeypatch, caplog) -> None:
    _clear_email_settings(monkeypatch)
    caplog.set_level(logging.INFO)

    assert email_service.send_password_reset_email("u@college.edu", "local-reset-tok") is False
    assert "local-reset-tok" in caplog.text

    caplog.clear()
    assert (
        email_service.send_staff_invite_email(
            to_email="staff@college.edu",
            target_role="TPO",
            department="MCA",
            invite_token="never-logged-invite-tok",
            expires_at_display="04 Jan 2027, 10:00",
        )
        is False
    )
    assert "never-logged-invite-tok" not in caplog.text
