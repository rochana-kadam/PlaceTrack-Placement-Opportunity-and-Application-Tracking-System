"""Protected one-time CLI to bootstrap the initial PlaceTrack Admin account.

Usage (from backend/):
    $env:BOOTSTRAP_ADMIN_NAME="PlaceTrack Admin"
    $env:BOOTSTRAP_ADMIN_EMAIL="admin@your-college.edu"
    $env:BOOTSTRAP_ADMIN_PASSWORD="StrongPassword!123"
    $env:BOOTSTRAP_ADMIN_INSTITUTION="Your College"
    python -m app.cli.bootstrap_admin

If BOOTSTRAP_ADMIN_PASSWORD is omitted, the script prompts interactively with getpass.
No credentials are hardcoded.
"""

import argparse
import getpass
import os
import sys

from sqlalchemy import func, select

from app.core.database import SessionLocal
from app.core.security import hash_password
import app.models  # noqa: F401
from app.models.user import ROLE_ADMIN, User
from app.services.audit_service import record_audit_log


def _is_valid_email(value: str) -> bool:
    cleaned = value.strip().lower()
    if "@" not in cleaned or cleaned.startswith("@") or cleaned.endswith("@"):
        return False
    domain = cleaned.rsplit("@", 1)[-1]
    return "." in domain and not domain.startswith(".") and not domain.endswith(".")


def bootstrap_admin(
    name: str,
    email: str,
    password: str,
    institution: str = "PlaceTrack College",
    *,
    dry_run: bool = False,
) -> int:
    clean_name = name.strip()
    clean_email = email.strip().lower()
    clean_institution = institution.strip() or "PlaceTrack College"

    if len(clean_name) < 2:
        print("Error: Admin name must be at least 2 characters.", file=sys.stderr)
        return 1
    if not _is_valid_email(clean_email):
        print("Error: Enter a valid email address.", file=sys.stderr)
        return 1
    if len(password) < 10:
        print("Error: Admin password must be at least 10 characters.", file=sys.stderr)
        return 1

    with SessionLocal() as db:
        admin_count = db.scalar(select(func.count(User.id)).where(User.role == ROLE_ADMIN)) or 0
        if admin_count > 0:
            print("Error: An Admin account already exists. Bootstrap is one-time only.", file=sys.stderr)
            return 1
        existing_user = db.scalar(select(User.id).where(User.email == clean_email))
        if existing_user is not None:
            print("Error: An account with this email already exists; refusing to overwrite.", file=sys.stderr)
            return 1
        if dry_run:
            print(f"[DRY RUN] Would create Admin account: {clean_email} ({clean_institution})")
            return 0

        admin_user = User(
            name=clean_name,
            email=clean_email,
            password_hash=hash_password(password),
            role=ROLE_ADMIN,
            institution=clean_institution,
            is_active=True,
        )
        db.add(admin_user)
        db.flush()
        record_audit_log(
            db,
            actor_id=admin_user.id,
            action="BOOTSTRAP_ADMIN",
            entity_type="user",
            entity_id=admin_user.id,
            details=f"Initial Admin account bootstrapped for {clean_email}",
        )
        db.commit()
        print(f"Admin account created successfully (id={admin_user.id}, email={clean_email}).")
        return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Bootstrap the initial PlaceTrack Admin account.")
    parser.add_argument("--dry-run", action="store_true", help="Validate inputs without writing to DB.")
    args = parser.parse_args()

    name = os.getenv("BOOTSTRAP_ADMIN_NAME") or input("Admin full name: ")
    email = os.getenv("BOOTSTRAP_ADMIN_EMAIL") or input("Admin email: ")
    institution = os.getenv("BOOTSTRAP_ADMIN_INSTITUTION") or "PlaceTrack College"
    password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD")
    if not password:
        password = getpass.getpass("Admin password (min 10 chars): ")
        confirm = getpass.getpass("Confirm admin password: ")
        if password != confirm:
            print("Error: Passwords do not match.", file=sys.stderr)
            return 1

    return bootstrap_admin(name, email, password, institution, dry_run=args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
