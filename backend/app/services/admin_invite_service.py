from datetime import datetime, timedelta, timezone
import secrets

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    generate_invite_token,
    hash_invite_token,
    hash_password,
)
from app.models.admin_assets import RoleInvite, StaffProfile
from app.models.notification import Notification
from app.models.user import (
    INVITE_ROLE_TO_USER_ROLE,
    ROLE_COORDINATOR,
    ROLE_STUDENT,
    ROLE_TPO,
    User,
)
from app.schemas.admin import (
    AdminDashboardKPIs,
    AdminDashboardResponse,
    InviteAcceptRequest,
    InviteCreateRequest,
    InviteOut,
    InviteVerifyResponse,
    StaffMemberOut,
)
from app.schemas.auth import LoginResponse, UserSummary
from app.services.audit_service import record_audit_log
from app.services.email_service import send_staff_invite_email

INVITE_EXPIRY_HOURS = 48


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _mask_email(email: str) -> str:
    local, _, domain = email.partition("@")
    if not domain:
        return "***"
    if len(local) <= 2:
        masked_local = local[0] + "*" * max(1, len(local) - 1)
    else:
        masked_local = local[0] + "*" * min(5, len(local) - 2) + local[-1]
    return f"{masked_local}@{domain}"


def _to_invite_out(
    invite: RoleInvite,
    now: datetime | None = None,
    *,
    email_sent: bool | None = None,
    message: str | None = None,
) -> InviteOut:
    return InviteOut(
        id=invite.id,
        email=invite.email,
        target_role=invite.target_role,
        department=invite.department,
        status=invite.computed_status(now),
        created_at=invite.created_at,
        expires_at=invite.expires_at,
        used_at=invite.used_at,
        revoked_at=invite.revoked_at,
        created_by=invite.created_by,
        email_sent=email_sent,
        message=message,
    )


def _generate_staff_code(target_role: str) -> str:
    prefix = "TPO" if target_role == "TPO" else "CRD"
    return f"STF-{_utcnow().year}-{prefix}-{secrets.token_hex(4).upper()}"


def get_admin_dashboard(db: Session, admin: User) -> AdminDashboardResponse:
    now = _utcnow()
    total_students = db.scalar(select(func.count(User.id)).where(User.role == ROLE_STUDENT)) or 0
    total_tpos = db.scalar(select(func.count(User.id)).where(User.role == ROLE_TPO)) or 0
    total_coordinators = (
        db.scalar(select(func.count(User.id)).where(User.role == ROLE_COORDINATOR)) or 0
    )

    invites = db.scalars(
        select(RoleInvite).order_by(RoleInvite.created_at.desc(), RoleInvite.id.desc())
    ).all()
    counts = {"PENDING": 0, "ACCEPTED": 0, "EXPIRED": 0, "REVOKED": 0}
    for inv in invites:
        counts[inv.computed_status(now)] += 1

    unread_notifications = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == admin.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )
    return AdminDashboardResponse(
        kpis=AdminDashboardKPIs(
            total_students=total_students,
            total_tpos=total_tpos,
            total_coordinators=total_coordinators,
            total_invites=len(invites),
            pending_invites=counts["PENDING"],
            accepted_invites=counts["ACCEPTED"],
            expired_invites=counts["EXPIRED"],
            revoked_invites=counts["REVOKED"],
        ),
        recent_invites=[_to_invite_out(inv, now) for inv in invites[:8]],
        unread_notifications=unread_notifications,
    )


def list_invites(
    db: Session,
    search: str = "",
    role_filter: str = "",
    status_filter: str = "",
) -> list[InviteOut]:
    now = _utcnow()
    stmt = select(RoleInvite).order_by(RoleInvite.created_at.desc(), RoleInvite.id.desc())
    if search.strip():
        stmt = stmt.where(RoleInvite.email.ilike(f"%{search.strip().lower()}%"))
    if role_filter.strip() and role_filter.strip().upper() != "ALL":
        stmt = stmt.where(RoleInvite.target_role == role_filter.strip().upper())
    invites = db.scalars(stmt).all()

    results = [_to_invite_out(inv, now) for inv in invites]
    if status_filter.strip() and status_filter.strip().upper() != "ALL":
        wanted = status_filter.strip().upper()
        results = [item for item in results if item.status == wanted]
    return results


def create_invite(
    db: Session, admin: User, payload: InviteCreateRequest
) -> InviteOut:
    existing_user = db.scalar(select(User).where(User.email == payload.email))
    if existing_user is not None:
        if existing_user.role == ROLE_STUDENT:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email belongs to an existing Student account and cannot be invited as staff.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = _utcnow()
    # Revoke any earlier pending invites for the same email so only the newest token stays valid.
    earlier_invites = db.scalars(
        select(RoleInvite).where(
            RoleInvite.email == payload.email,
            RoleInvite.used_at.is_(None),
            RoleInvite.revoked_at.is_(None),
        )
    ).all()
    for prev in earlier_invites:
        if prev.computed_status(now) == "PENDING":
            prev.revoked_at = now

    raw_token = generate_invite_token()
    expires_at = now + timedelta(hours=INVITE_EXPIRY_HOURS)
    invite = RoleInvite(
        email=payload.email,
        target_role=payload.target_role,
        department=payload.department,
        token_hash=hash_invite_token(raw_token),
        expires_at=expires_at,
        created_by=admin.id,
        created_at=now,
    )
    db.add(invite)
    db.flush()
    record_audit_log(
        db,
        actor_id=admin.id,
        action="CREATE_STAFF_INVITE",
        entity_type="role_invite",
        entity_id=invite.id,
        details=f"Invited {invite.email} as {invite.target_role}",
    )
    db.commit()
    db.refresh(invite)

    sent = send_staff_invite_email(
        to_email=invite.email,
        target_role=invite.target_role,
        department=invite.department,
        invite_token=raw_token,
        expires_at_display=expires_at.strftime("%d %b %Y, %H:%M"),
    )
    if not sent:
        record_audit_log(
            db,
            actor_id=admin.id,
            action="INVITE_EMAIL_FAILED",
            entity_type="role_invite",
            entity_id=invite.id,
            details=f"Failed to deliver invite email to {invite.email}",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "Invitation record was saved as pending, but email delivery failed "
                "(email provider is unavailable or not configured). Configure Brevo/Resend API or SMTP and click Resend."
            ),
        )

    return _to_invite_out(
        invite,
        now,
        email_sent=True,
        message=f"Invitation email sent to {invite.email}.",
    )


def revoke_invite(db: Session, admin: User, invite_id: int) -> InviteOut:
    invite = db.get(RoleInvite, invite_id)
    if invite is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    current_status = invite.computed_status()
    if current_status == "ACCEPTED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Accepted invitations cannot be revoked.",
        )
    if current_status == "REVOKED":
        return _to_invite_out(invite, message="Invitation is already revoked.")

    invite.revoked_at = _utcnow()
    record_audit_log(
        db,
        actor_id=admin.id,
        action="REVOKE_STAFF_INVITE",
        entity_type="role_invite",
        entity_id=invite.id,
        details=f"Revoked invitation for {invite.email} ({invite.target_role})",
    )
    db.commit()
    db.refresh(invite)
    return _to_invite_out(invite, message="Invitation revoked.")


def resend_invite(db: Session, admin: User, invite_id: int) -> InviteOut:
    invite = db.get(RoleInvite, invite_id)
    if invite is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if invite.used_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Accepted invitations cannot be resent.",
        )

    existing_user = db.scalar(select(User.id).where(User.email == invite.email))
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = _utcnow()
    raw_token = generate_invite_token()
    expires_at = now + timedelta(hours=INVITE_EXPIRY_HOURS)
    invite.token_hash = hash_invite_token(raw_token)
    invite.expires_at = expires_at
    invite.revoked_at = None
    record_audit_log(
        db,
        actor_id=admin.id,
        action="RESEND_STAFF_INVITE",
        entity_type="role_invite",
        entity_id=invite.id,
        details=f"Generated new token and resent invite to {invite.email} ({invite.target_role})",
    )
    db.commit()
    db.refresh(invite)

    sent = send_staff_invite_email(
        to_email=invite.email,
        target_role=invite.target_role,
        department=invite.department,
        invite_token=raw_token,
        expires_at_display=expires_at.strftime("%d %b %Y, %H:%M"),
    )
    if not sent:
        record_audit_log(
            db,
            actor_id=admin.id,
            action="INVITE_EMAIL_FAILED",
            entity_type="role_invite",
            entity_id=invite.id,
            details=f"Failed to redeliver invite email to {invite.email}",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "A new invitation token was generated, but email delivery failed "
                "(email provider is unavailable or not configured). Configure Brevo/Resend API or SMTP and retry."
            ),
        )

    return _to_invite_out(
        invite,
        now,
        email_sent=True,
        message=f"Invitation resent to {invite.email}.",
    )


def verify_invite_token(db: Session, raw_token: str) -> InviteVerifyResponse:
    cleaned = raw_token.strip()
    if len(cleaned) < 10:
        return InviteVerifyResponse(
            valid=False,
            status="INVALID",
            message="This invitation link is invalid.",
        )

    token_digest = hash_invite_token(cleaned)
    invite = db.scalar(select(RoleInvite).where(RoleInvite.token_hash == token_digest))
    if invite is None:
        return InviteVerifyResponse(
            valid=False,
            status="INVALID",
            message="This invitation link is invalid.",
        )

    current_status = invite.computed_status()
    messages = {
        "PENDING": "Invitation verified. Complete the form below to create your account.",
        "ACCEPTED": "This invitation has already been used.",
        "EXPIRED": "This invitation link has expired. Ask an Admin to resend it.",
        "REVOKED": "This invitation link has been revoked.",
    }
    return InviteVerifyResponse(
        valid=current_status == "PENDING",
        status=current_status,
        masked_email=_mask_email(invite.email),
        target_role=invite.target_role,
        department=invite.department,
        expires_at=invite.expires_at,
        message=messages[current_status],
    )


def accept_invite(db: Session, payload: InviteAcceptRequest) -> LoginResponse:
    token_digest = hash_invite_token(payload.token.strip())
    now = _utcnow()

    # Lock matching row where supported (MySQL InnoDB) and re-check status inside one transaction.
    invite = db.scalar(
        select(RoleInvite)
        .where(RoleInvite.token_hash == token_digest)
        .with_for_update()
    )
    if invite is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation link is invalid.",
        )

    current_status = invite.computed_status(now)
    if current_status == "REVOKED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation link has been revoked.",
        )
    if current_status == "ACCEPTED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This invitation has already been used.",
        )
    if current_status == "EXPIRED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation link has expired.",
        )

    if payload.email != invite.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The email address does not match this invitation.",
        )

    mapped_role = INVITE_ROLE_TO_USER_ROLE.get(invite.target_role)
    if mapped_role is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation has an unsupported role.",
        )

    existing_user = db.scalar(select(User).where(User.email == invite.email))
    if existing_user is not None:
        if existing_user.role == ROLE_STUDENT:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "An existing Student account uses this email. Students cannot be converted "
                    "into staff accounts via invitation; please use an institutional staff email "
                    "or contact the Admin."
                ),
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    # Atomic conditional claim prevents double-acceptance even on SQLite / concurrent workers.
    # synchronize_session=False avoids SQLAlchemy's Python evaluator crashing when SQLite
    # returns offset-naive expires_at values while `now` is UTC offset-aware.
    claimed = db.execute(
        update(RoleInvite)
        .where(
            RoleInvite.id == invite.id,
            RoleInvite.used_at.is_(None),
            RoleInvite.revoked_at.is_(None),
            RoleInvite.expires_at > now,
        )
        .values(used_at=now)
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This invitation is no longer available or has already been used.",
        )

    try:
        user = User(
            name=payload.full_name,
            email=invite.email,
            password_hash=hash_password(payload.password),
            role=mapped_role,
            contact_number=payload.contact_number,
            institution=payload.institution or invite.department or "PlaceTrack College",
            is_active=True,
        )
        db.add(user)
        db.flush()

        # Retry staff_code generation if a rare random collision ever hits the unique constraint.
        for attempt in range(5):
            code = _generate_staff_code(invite.target_role)
            sp = StaffProfile(
                user_id=user.id,
                staff_code=code,
                department=invite.department,
                invited_by=invite.created_by,
                approved_at=now,
            )
            try:
                with db.begin_nested():
                    db.add(sp)
                    db.flush()
                break
            except IntegrityError:
                if attempt == 4:
                    raise

        record_audit_log(
            db,
            actor_id=user.id,
            action="ACCEPT_STAFF_INVITE",
            entity_type="role_invite",
            entity_id=invite.id,
            details=f"{invite.email} accepted invite as {invite.target_role} (user_id={user.id})",
        )
        if invite.created_by is not None:
            db.add(
                Notification(
                    user_id=invite.created_by,
                    title="Staff invitation accepted",
                    message=f"{user.name} ({invite.email}) joined as {invite.target_role}.",
                    category="Staff Onboarding",
                    action_label="View Invitations",
                    action_target="admin-invites.html",
                    is_read=False,
                )
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    except Exception:
        db.rollback()
        raise

    db.refresh(user)
    token = create_access_token(subject=str(user.id), role=user.role)
    return LoginResponse(
        access_token=token,
        user=UserSummary.model_validate(user),
    )


def list_staff_members(db: Session) -> list[StaffMemberOut]:
    users = db.scalars(
        select(User)
        .where(User.role.in_([ROLE_TPO, ROLE_COORDINATOR]))
        .order_by(User.created_at.desc(), User.id.desc())
    ).all()
    profiles = {
        sp.user_id: sp
        for sp in db.scalars(select(StaffProfile)).all()
    }
    return [
        StaffMemberOut(
            id=u.id,
            name=u.name,
            email=u.email,
            role=u.role,
            contact_number=u.contact_number,
            institution=u.institution,
            is_active=u.is_active,
            staff_code=profiles[u.id].staff_code if u.id in profiles else None,
            department=profiles[u.id].department if u.id in profiles else "",
            created_at=u.created_at,
        )
        for u in users
    ]


def update_staff_status(
    db: Session, admin: User, user_id: int, is_active: bool
) -> StaffMemberOut:
    if user_id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot deactivate your own Admin account.",
        )
    user = db.get(User, user_id)
    if user is None or user.role not in (ROLE_TPO, ROLE_COORDINATOR):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff account not found.",
        )
    user.is_active = is_active
    record_audit_log(
        db,
        actor_id=admin.id,
        action="UPDATE_STAFF_STATUS",
        entity_type="user",
        entity_id=user.id,
        details=f"Set {user.email} ({user.role}) is_active={is_active}",
    )
    db.commit()
    db.refresh(user)
    sp = db.scalar(select(StaffProfile).where(StaffProfile.user_id == user.id))
    return StaffMemberOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        contact_number=user.contact_number,
        institution=user.institution,
        is_active=user.is_active,
        staff_code=sp.staff_code if sp else None,
        department=sp.department if sp else "",
        created_at=user.created_at,
    )
