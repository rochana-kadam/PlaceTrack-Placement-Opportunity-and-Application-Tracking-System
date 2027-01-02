from email.message import EmailMessage
import logging
import smtplib

import httpx

from app.core.config import settings

logger = logging.getLogger("uvicorn.error")

BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"
RESEND_API_URL = "https://api.resend.com/emails"


def _has_email_provider() -> bool:
    return bool(
        settings.brevo_api_key.strip()
        or settings.resend_api_key.strip()
        or settings.smtp_host.strip()
    )


def _sender_identity() -> tuple[str, str]:
    sender_email = (
        settings.smtp_from_email.strip()
        or settings.smtp_user.strip()
        or "noreply@placetrack.local"
    )
    sender_name = settings.email_from_name.strip() or "PlaceTrack"
    return sender_name, sender_email


def _send_via_brevo(to_email: str, subject: str, body: str, *, log_context: str) -> bool:
    sender_name, sender_email = _sender_identity()
    try:
        response = httpx.post(
            BREVO_API_URL,
            headers={
                "api-key": settings.brevo_api_key.strip(),
                "accept": "application/json",
                "content-type": "application/json",
            },
            json={
                "sender": {"name": sender_name, "email": sender_email},
                "to": [{"email": to_email}],
                "subject": subject,
                "textContent": body,
            },
            timeout=10.0,
        )
        if 200 <= response.status_code < 300:
            return True
        logger.error(
            "Brevo API rejected %s for %s (status=%s).",
            log_context,
            to_email,
            response.status_code,
        )
        return False
    except Exception:
        logger.error("Failed to send %s via Brevo API for %s.", log_context, to_email)
        return False


def _send_via_resend(to_email: str, subject: str, body: str, *, log_context: str) -> bool:
    sender_name, sender_email = _sender_identity()
    try:
        response = httpx.post(
            RESEND_API_URL,
            headers={
                "Authorization": f"Bearer {settings.resend_api_key.strip()}",
                "Content-Type": "application/json",
            },
            json={
                "from": f"{sender_name} <{sender_email}>",
                "to": [to_email],
                "subject": subject,
                "text": body,
            },
            timeout=10.0,
        )
        if 200 <= response.status_code < 300:
            return True
        logger.error(
            "Resend API rejected %s for %s (status=%s).",
            log_context,
            to_email,
            response.status_code,
        )
        return False
    except Exception:
        logger.error("Failed to send %s via Resend API for %s.", log_context, to_email)
        return False


def _send_via_smtp(to_email: str, subject: str, body: str, *, log_context: str) -> bool:
    _, sender_email = _sender_identity()
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender_email
    msg["To"] = to_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=10) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user.strip():
                server.login(settings.smtp_user.strip(), settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception:
        logger.error("Failed to send %s via SMTP for %s.", log_context, to_email)
        return False


def _deliver_email(to_email: str, subject: str, body: str, *, log_context: str) -> bool:
    """Deliver email via HTTPS API (Brevo/Resend) when configured, falling back to SMTP.

    Never logs message bodies or secret tokens.
    """
    if settings.brevo_api_key.strip():
        return _send_via_brevo(to_email, subject, body, log_context=log_context)
    if settings.resend_api_key.strip():
        return _send_via_resend(to_email, subject, body, log_context=log_context)
    if settings.smtp_host.strip():
        return _send_via_smtp(to_email, subject, body, log_context=log_context)
    return False


def send_password_reset_email(to_email: str, reset_token: str) -> bool:
    """Send a password reset link via HTTPS API or SMTP when configured; otherwise log locally.

    Returns True when sent, False when logged for local development or when delivery fails.
    """
    base_url = settings.frontend_base_url.rstrip("/")
    reset_url = f"{base_url}/pages/reset-password.html?token={reset_token}"

    if not _has_email_provider():
        logger.info(
            "Password reset requested for %s | local link: %s",
            to_email,
            reset_url,
        )
        return False

    body = (
        "Hello,\n\n"
        "A password reset was requested for your PlaceTrack account. "
        "Open the link below within 15 minutes to choose a new password:\n\n"
        f"{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email."
    )
    return _deliver_email(
        to_email,
        "Reset your PlaceTrack password",
        body,
        log_context="password reset email",
    )


def send_staff_invite_email(
    to_email: str,
    target_role: str,
    department: str,
    invite_token: str,
    expires_at_display: str,
) -> bool:
    """Send a staff onboarding invitation email via HTTPS API or SMTP.

    Never logs the raw invitation token. Returns True only when delivery succeeds.
    """
    base_url = settings.frontend_base_url.rstrip("/")
    accept_url = f"{base_url}/pages/accept-invite.html?token={invite_token}"

    if not _has_email_provider():
        logger.warning(
            "Email provider is not configured; staff invitation email for %s (%s) was not delivered.",
            to_email,
            target_role,
        )
        return False

    role_label = "Training & Placement Officer (TPO)" if target_role == "TPO" else "Placement Coordinator"
    dept_line = f"Department: {department}\n" if department else ""
    body = (
        "Hello,\n\n"
        f"You have been invited to create a {role_label} account on PlaceTrack.\n"
        f"{dept_line}"
        f"This invitation expires on {expires_at_display} (UTC).\n\n"
        "Open the link below to verify your invitation and set up your account:\n\n"
        f"{accept_url}\n\n"
        "If you were not expecting this invitation, you can safely ignore this email."
    )
    return _deliver_email(
        to_email,
        f"You're invited to join PlaceTrack as {role_label}",
        body,
        log_context=f"staff invitation email ({target_role})",
    )
