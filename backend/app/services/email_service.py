from email.message import EmailMessage
import logging
import smtplib

from app.core.config import settings

logger = logging.getLogger("uvicorn.error")


def send_password_reset_email(to_email: str, reset_token: str) -> bool:
    """Send a password reset link via SMTP when configured; otherwise log locally.

    Returns True when sent via SMTP, False when logged for local development.
    """
    base_url = settings.frontend_base_url.rstrip("/")
    reset_url = f"{base_url}/pages/reset-password.html?token={reset_token}"

    if not settings.smtp_host.strip():
        logger.info(
            "Password reset requested for %s | local link: %s",
            to_email,
            reset_url,
        )
        return False

    sender = settings.smtp_from_email.strip() or settings.smtp_user.strip() or "noreply@placetrack.local"
    msg = EmailMessage()
    msg["Subject"] = "Reset your PlaceTrack password"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        "Hello,\n\n"
        "A password reset was requested for your PlaceTrack account. "
        "Open the link below within 15 minutes to choose a new password:\n\n"
        f"{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email."
    )

    try:
        with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=10) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user.strip():
                server.login(settings.smtp_user.strip(), settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception:
        logger.exception("Failed to send password reset email via SMTP for %s", to_email)
        return False


def send_staff_invite_email(
    to_email: str,
    target_role: str,
    department: str,
    invite_token: str,
    expires_at_display: str,
) -> bool:
    """Send a staff onboarding invitation email via SMTP.

    Never logs the raw invitation token. Returns True only when SMTP delivery succeeds.
    """
    base_url = settings.frontend_base_url.rstrip("/")
    accept_url = f"{base_url}/pages/accept-invite.html?token={invite_token}"

    if not settings.smtp_host.strip():
        logger.warning(
            "SMTP is not configured; staff invitation email for %s (%s) was not delivered.",
            to_email,
            target_role,
        )
        return False

    role_label = "Training & Placement Officer (TPO)" if target_role == "TPO" else "Placement Coordinator"
    dept_line = f"Department: {department}\n" if department else ""
    sender = settings.smtp_from_email.strip() or settings.smtp_user.strip() or "noreply@placetrack.local"

    msg = EmailMessage()
    msg["Subject"] = f"You're invited to join PlaceTrack as {role_label}"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        "Hello,\n\n"
        f"You have been invited to create a {role_label} account on PlaceTrack.\n"
        f"{dept_line}"
        f"This invitation expires on {expires_at_display} (UTC).\n\n"
        "Open the link below to verify your invitation and set up your account:\n\n"
        f"{accept_url}\n\n"
        "If you were not expecting this invitation, you can safely ignore this email."
    )

    try:
        with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=10) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user.strip():
                server.login(settings.smtp_user.strip(), settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception:
        logger.error("Failed to send staff invitation email via SMTP for %s (%s).", to_email, target_role)
        return False
