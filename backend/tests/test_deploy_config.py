from app.core.database import _normalize_database_url


def test_normalize_database_url_converts_aiven_mysql_ssl() -> None:
    url, connect_args = _normalize_database_url(
        "mysql://avnadmin:secret@mysql-host.aivencloud.com:12345/defaultdb?ssl-mode=REQUIRED"
    )
    assert url == "mysql+pymysql://avnadmin:secret@mysql-host.aivencloud.com:12345/defaultdb"
    assert connect_args == {"ssl": {"check_hostname": False}}


def test_normalize_database_url_preserves_charset_and_sqlite() -> None:
    mysql_url, mysql_args = _normalize_database_url(
        "mysql+pymysql://user:pass@127.0.0.1:3306/placetrack?charset=utf8mb4"
    )
    assert mysql_url == "mysql+pymysql://user:pass@127.0.0.1:3306/placetrack?charset=utf8mb4"
    assert mysql_args == {}

    sqlite_url, sqlite_args = _normalize_database_url("sqlite:///./placetrack.db")
    assert sqlite_url == "sqlite:///./placetrack.db"
    assert sqlite_args == {"check_same_thread": False}
