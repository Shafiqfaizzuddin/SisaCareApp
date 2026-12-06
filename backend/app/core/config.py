from functools import lru_cache
from ipaddress import ip_address
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from pydantic import AliasChoices, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]
BACKEND_ROOT = PROJECT_ROOT / "backend"


class Settings(BaseSettings):
    app_name: str = "SisaCare.AI API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"
    serve_frontend: bool = False

    yolo_model_path: Path = Path("ai/models/expV2.pt")
    yolo_confidence_threshold: float = Field(default=0.35, ge=0.0, le=1.0)

    ollama_base_url: str = "http://localhost:11434"
    ollama_vision_model: str = ""
    ollama_report_model: str = Field(
        default="llama3.2",
        validation_alias=AliasChoices("OLLAMA_REPORT_MODEL", "OLLAMA_MODEL"),
    )
    ollama_vision_timeout_seconds: float = Field(
        default=120.0,
        gt=0.0,
        le=300.0,
        validation_alias=AliasChoices(
            "OLLAMA_VISION_TIMEOUT_SECONDS",
            "OLLAMA_TIMEOUT_SECONDS",
        ),
    )
    ollama_report_timeout_seconds: float = Field(
        default=60.0,
        gt=0.0,
        le=300.0,
        validation_alias=AliasChoices(
            "OLLAMA_REPORT_TIMEOUT_SECONDS",
            "OLLAMA_TIMEOUT_SECONDS",
        ),
    )
    ollama_keep_alive: str = "10m"
    ollama_allow_remote: bool = False
    inference_container_network: bool = False

    florence_service_url: str = "http://127.0.0.1:8765"
    florence_service_timeout_seconds: float = Field(default=120.0, gt=0.0, le=300.0)

    max_upload_size: int = Field(default=10 * 1024 * 1024, gt=0)
    max_image_pixels: int = Field(default=40_000_000, gt=0)
    upload_dir: Path = Path("backend/storage/tmp/uploads")
    annotated_output_dir: Path = Path("backend/storage/tmp/annotated")
    database_path: Path = Path("backend/storage/sisacare.db")
    persistence_backend: str = "sqlite"
    postgres_database_url: SecretStr = SecretStr("")
    report_assets_dir: Path = Path("backend/storage/reports")
    hotspot_forecast_database_path: Path | None = None

    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_service_role_key: SecretStr = SecretStr("")
    google_client_id: str = ""
    cors_allowed_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173"
    )
    ai_rate_limit_requests: int = Field(default=5, gt=0)
    ai_rate_limit_window_seconds: int = Field(default=60, gt=0)
    session_idle_seconds: int = Field(default=3600, ge=60, le=604800)
    session_absolute_seconds: int = Field(default=43200, ge=300, le=2592000)
    session_cookie_secure: bool = False

    # Admin and resident notifications may use separate sender identities.
    admin_notification_email: str = ""
    admin_smtp_host: str = ""
    admin_smtp_port: int = Field(default=587, ge=1, le=65535)
    admin_smtp_username: str = ""
    admin_smtp_password: SecretStr = SecretStr("")
    admin_smtp_from: str = ""
    admin_smtp_security: str = "starttls"
    user_smtp_host: str = ""
    user_smtp_port: int = Field(default=587, ge=1, le=65535)
    user_smtp_username: str = ""
    user_smtp_password: SecretStr = SecretStr("")
    user_smtp_from: str = ""
    user_smtp_security: str = "starttls"
    email_public_base_url: str = "http://localhost:5173"
    notify_citizen_on_assignment: bool = False
    notify_citizen_on_progress: bool = False
    notify_admin_on_status: bool = True
    background_delivery_enabled: bool = True
    telegram_bot_token: SecretStr = SecretStr("")
    telegram_admin_chat_id: str = ""


    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator(
        "yolo_model_path",
        "upload_dir",
        "annotated_output_dir",
        "database_path",
        "report_assets_dir",
        "hotspot_forecast_database_path",
        mode="after",
    )
    @classmethod
    def resolve_project_path(cls, value: Path | None) -> Path | None:
        """Resolve configured relative paths consistently from the project root."""

        if value is None:
            return None
        expanded_path = value.expanduser()
        if expanded_path.is_absolute():
            return expanded_path.resolve()
        return (PROJECT_ROOT / expanded_path).resolve()

    @field_validator("log_level", mode="after")
    @classmethod
    def validate_log_level(cls, value: str) -> str:
        normalized = value.strip().upper()
        if normalized not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
            raise ValueError("LOG_LEVEL must be a standard Python logging level.")
        return normalized

    @field_validator("ollama_vision_model", "ollama_report_model", mode="after")
    @classmethod
    def validate_ollama_model_name(cls, value: str) -> str:
        return value.strip()

    @field_validator("ollama_keep_alive", mode="after")
    @classmethod
    def validate_ollama_keep_alive(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("OLLAMA_KEEP_ALIVE must not be empty.")
        return normalized

    @field_validator("ollama_report_model", mode="after")
    @classmethod
    def require_report_model(cls, value: str) -> str:
        if not value:
            raise ValueError("OLLAMA_REPORT_MODEL must not be empty.")
        return value

    @model_validator(mode="after")
    def validate_service_configuration(self) -> "Settings":
        if self.persistence_backend not in {"sqlite", "postgres"}:
            raise ValueError("PERSISTENCE_BACKEND must be sqlite or postgres.")
        if self.persistence_backend == "postgres":
            database_url = self.postgres_database_url.get_secret_value()
            parsed_database_url = urlparse(database_url)
            if parsed_database_url.scheme not in {"postgres", "postgresql"} or not parsed_database_url.hostname:
                raise ValueError("POSTGRES_DATABASE_URL must be a PostgreSQL connection URL.")
            if parsed_database_url.hostname not in {"localhost", "127.0.0.1", "::1"}:
                ssl_mode = parse_qs(parsed_database_url.query).get("sslmode", [""])[0]
                if ssl_mode not in {"require", "verify-ca", "verify-full"}:
                    raise ValueError("Remote POSTGRES_DATABASE_URL must require TLS (sslmode=require or stronger).")
            if not self.supabase_url or not self.supabase_service_role_key.get_secret_value():
                raise ValueError("PostgreSQL mode requires SUPABASE_URL and server-only SUPABASE_SERVICE_ROLE_KEY.")
        for channel in ("admin", "user"):
            if getattr(self, f"{channel}_smtp_security") not in {"starttls", "ssl", "none"}:
                raise ValueError(f"{channel.upper()}_SMTP_SECURITY must be starttls, ssl, or none.")
        if self.app_env.lower() == "production" and any(
            getattr(self, f"{channel}_smtp_host") and getattr(self, f"{channel}_smtp_security") == "none"
            for channel in ("admin", "user")
        ):
            raise ValueError("SMTP encryption is required in production.")
        if self.telegram_admin_chat_id and not self.telegram_admin_chat_id.startswith("-100"):
            raise ValueError("TELEGRAM_ADMIN_CHAT_ID must be a private channel ID beginning with -100.")
        if self.telegram_admin_chat_id and not self.telegram_admin_chat_id[1:].isdigit():
            raise ValueError("TELEGRAM_ADMIN_CHAT_ID must be numeric.")
        public_url = urlparse(self.email_public_base_url)
        if (public_url.scheme not in {"http", "https"} or not public_url.hostname
                or public_url.username or public_url.password or public_url.query
                or public_url.fragment or public_url.path not in {"", "/"}):
            raise ValueError("EMAIL_PUBLIC_BASE_URL must be an HTTP or HTTPS site origin.")
        if self.app_env.lower() == "production" and any(
            getattr(self, f"{channel}_smtp_host") for channel in ("admin", "user")
        ) and public_url.scheme != "https":
            raise ValueError("EMAIL_PUBLIC_BASE_URL must use HTTPS when email is enabled in production.")
        if self.app_env.lower() == "production" and not self.session_cookie_secure:
            raise ValueError("SESSION_COOKIE_SECURE must be true in production.")
        parsed_florence_url = urlparse(self.florence_service_url)
        if parsed_florence_url.scheme != "http" or not parsed_florence_url.hostname:
            raise ValueError("FLORENCE_SERVICE_URL must be a loopback HTTP URL.")
        try:
            florence_is_loopback = ip_address(parsed_florence_url.hostname).is_loopback
        except ValueError:
            florence_is_loopback = parsed_florence_url.hostname == "localhost"
        florence_is_container_service = (
            self.inference_container_network
            and parsed_florence_url.hostname == "florence"
            and parsed_florence_url.port == 8765
        )
        if (
            not (florence_is_loopback or florence_is_container_service)
            or parsed_florence_url.path not in {"", "/"}
            or parsed_florence_url.username is not None
            or parsed_florence_url.password is not None
            or parsed_florence_url.query
            or parsed_florence_url.fragment
        ):
            raise ValueError("FLORENCE_SERVICE_URL must point to the local service root.")
        parsed_ollama_url = urlparse(self.ollama_base_url)
        if (
            parsed_ollama_url.scheme not in {"http", "https"}
            or not parsed_ollama_url.hostname
        ):
            raise ValueError("OLLAMA_BASE_URL must be a valid HTTP or HTTPS URL.")

        hostname = parsed_ollama_url.hostname
        is_loopback = hostname == "localhost"
        if not is_loopback:
            try:
                is_loopback = ip_address(hostname).is_loopback
            except ValueError:
                is_loopback = False
        ollama_is_container_service = (
            self.inference_container_network
            and parsed_ollama_url.scheme == "http"
            and hostname == "ollama"
            and parsed_ollama_url.port == 11434
            and parsed_ollama_url.path in {"", "/"}
            and not any((parsed_ollama_url.username, parsed_ollama_url.password,
                         parsed_ollama_url.query, parsed_ollama_url.fragment))
        )
        if not (is_loopback or ollama_is_container_service or self.ollama_allow_remote):
            raise ValueError(
                "Remote Ollama hosts require OLLAMA_ALLOW_REMOTE=true."
            )

        has_supabase_url = bool(self.supabase_url.strip())
        has_supabase_key = bool(self.supabase_publishable_key.strip())
        if has_supabase_url != has_supabase_key:
            raise ValueError(
                "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together."
            )
        if has_supabase_url:
            parsed_supabase_url = urlparse(self.supabase_url)
            local_supabase = parsed_supabase_url.hostname in {"localhost", "127.0.0.1", "::1"}
            if (
                parsed_supabase_url.scheme not in ({"http", "https"} if local_supabase else {"https"})
                or not parsed_supabase_url.hostname
            ):
                raise ValueError("SUPABASE_URL must use HTTPS except on loopback.")
        return self

    @property
    def allowed_cors_origins(self) -> list[str]:
        """Return explicit browser origins; wildcard origins are not accepted."""

        origins = [
            origin.strip().rstrip("/")
            for origin in self.cors_allowed_origins.split(",")
            if origin.strip()
        ]
        if "*" in origins:
            raise ValueError("CORS_ALLOWED_ORIGINS cannot contain a wildcard.")
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
