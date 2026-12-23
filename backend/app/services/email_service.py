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
