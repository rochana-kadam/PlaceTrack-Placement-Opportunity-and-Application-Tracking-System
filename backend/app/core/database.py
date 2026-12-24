from collections.abc import Generator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


def _normalize_database_url(raw_url: str, force_ssl: bool = False) -> tuple[str, dict]:
    """Normalize cloud MySQL URIs (like Aiven) for SQLAlchemy + PyMySQL."""
    url = raw_url.strip()
    if url.startswith("mysql://"):
        url = "mysql+pymysql://" + url[len("mysql://") :]

    if url.startswith("sqlite"):
        return url, {"check_same_thread": False}

    parts = urlsplit(url)
    query_pairs = parse_qsl(parts.query, keep_blank_values=True)
    ssl_requested = force_ssl
    filtered_pairs: list[tuple[str, str]] = []
    for key, val in query_pairs:
        lower_key = key.lower().replace("_", "-")
        if lower_key in {"ssl-mode", "ssl"}:
            if val.strip().lower() not in {"", "0", "false", "disabled", "off", "none"}:
                ssl_requested = True
            continue
        filtered_pairs.append((key, val))

    clean_url = urlunsplit(parts._replace(query=urlencode(filtered_pairs)))
    connect_args = {"ssl": {"check_hostname": False}} if ssl_requested else {}
    return clean_url, connect_args


def _build_engine():
    db_url, connect_args = _normalize_database_url(settings.database_url, settings.mysql_ssl)
    return create_engine(
        db_url,
        connect_args=connect_args,
        pool_pre_ping=True,
    )


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Declarative base for all SQLAlchemy models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
