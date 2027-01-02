from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "PlaceTrack API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./placetrack.db"
    secret_key: str = "dev-placetrack-secret-key-change-before-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    cors_origins: str = (
        "http://127.0.0.1:5500,http://localhost:5500,"
        "http://127.0.0.1:3000,http://localhost:3000,"
        "http://127.0.0.1:5173,http://localhost:5173,"
        "http://127.0.0.1:8080,http://localhost:8080,"
        "http://127.0.0.1:8001,http://localhost:8001"
    )
    frontend_base_url: str = "http://127.0.0.1:5500"
    cors_origin_regex: str = ""
    auto_init_db: bool = False
    auto_seed_demo: bool = False
    mysql_ssl: bool = False
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_use_tls: bool = True
    email_from_name: str = "PlaceTrack"
    brevo_api_key: str = ""
    resend_api_key: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
