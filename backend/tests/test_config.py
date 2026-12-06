from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.config import PROJECT_ROOT, Settings


def test_ai_configuration_has_project_relative_development_defaults() -> None:
    settings = Settings(_env_file=None)

    assert settings.yolo_model_path == PROJECT_ROOT / "ai" / "models" / "expV2.pt"
    assert settings.yolo_confidence_threshold == 0.35
    assert settings.ollama_base_url == "http://localhost:11434"
    assert settings.ollama_vision_model == ""
    assert settings.ollama_report_model == "llama3.2"
    assert settings.ollama_vision_timeout_seconds == 120.0
    assert settings.ollama_report_timeout_seconds == 60.0
    assert settings.ollama_keep_alive == "10m"
    assert settings.max_upload_size == 10 * 1024 * 1024
    assert settings.max_image_pixels == 40_000_000
    assert settings.ai_rate_limit_requests == 5
    assert settings.ai_rate_limit_window_seconds == 60
    assert settings.upload_dir == (
        PROJECT_ROOT / "backend" / "storage" / "tmp" / "uploads"
    )
    assert settings.annotated_output_dir == (
        PROJECT_ROOT / "backend" / "storage" / "tmp" / "annotated"
    )
    assert settings.database_path == (
        PROJECT_ROOT / "backend" / "storage" / "sisacare.db"
    )
    assert settings.report_assets_dir == (
        PROJECT_ROOT / "backend" / "storage" / "reports"
    )


def test_relative_ai_paths_are_resolved_from_project_root(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    monkeypatch.chdir(tmp_path)

    settings = Settings(
        _env_file=None,
        yolo_model_path=Path("models/custom.pt"),
        upload_dir=Path("runtime/uploads"),
        annotated_output_dir=Path("runtime/annotated"),
        database_path=Path("runtime/database.db"),
        report_assets_dir=Path("runtime/reports"),
    )

    assert settings.yolo_model_path == PROJECT_ROOT / "models" / "custom.pt"
    assert settings.upload_dir == PROJECT_ROOT / "runtime" / "uploads"
    assert settings.annotated_output_dir == PROJECT_ROOT / "runtime" / "annotated"
    assert settings.database_path == PROJECT_ROOT / "runtime" / "database.db"
    assert settings.report_assets_dir == PROJECT_ROOT / "runtime" / "reports"


def test_ai_configuration_can_be_overridden_with_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("YOLO_MODEL_PATH", "models/alternate.pt")
    monkeypatch.setenv("YOLO_CONFIDENCE_THRESHOLD", "0.6")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:11500")
    monkeypatch.setenv("OLLAMA_VISION_MODEL", "vision-model")
    monkeypatch.setenv("OLLAMA_REPORT_MODEL", "custom-report-model")
    monkeypatch.setenv("OLLAMA_VISION_TIMEOUT_SECONDS", "150")
    monkeypatch.setenv("OLLAMA_REPORT_TIMEOUT_SECONDS", "75")
    monkeypatch.setenv("OLLAMA_KEEP_ALIVE", "15m")
    monkeypatch.setenv("MAX_UPLOAD_SIZE", "2097152")
    monkeypatch.setenv("UPLOAD_DIR", "runtime/incoming")
    monkeypatch.setenv("ANNOTATED_OUTPUT_DIR", "runtime/results")
    monkeypatch.setenv("DATABASE_PATH", "runtime/database.db")
    monkeypatch.setenv("REPORT_ASSETS_DIR", "runtime/reports")

    settings = Settings(_env_file=None)

    assert settings.yolo_model_path == PROJECT_ROOT / "models" / "alternate.pt"
    assert settings.yolo_confidence_threshold == 0.6
    assert settings.ollama_base_url == "http://127.0.0.1:11500"
    assert settings.ollama_vision_model == "vision-model"
    assert settings.ollama_report_model == "custom-report-model"
    assert settings.ollama_vision_timeout_seconds == 150.0
    assert settings.ollama_report_timeout_seconds == 75.0
    assert settings.ollama_keep_alive == "15m"
    assert settings.max_upload_size == 2 * 1024 * 1024
    assert settings.upload_dir == PROJECT_ROOT / "runtime" / "incoming"
    assert settings.annotated_output_dir == PROJECT_ROOT / "runtime" / "results"
    assert settings.database_path == PROJECT_ROOT / "runtime" / "database.db"
    assert settings.report_assets_dir == PROJECT_ROOT / "runtime" / "reports"


def test_legacy_ollama_model_remains_a_report_model_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("OLLAMA_REPORT_MODEL", raising=False)
    monkeypatch.setenv("OLLAMA_MODEL", "legacy-report-model")

    assert Settings(_env_file=None).ollama_report_model == "legacy-report-model"

    monkeypatch.setenv("OLLAMA_REPORT_MODEL", "current-report-model")

    assert Settings(_env_file=None).ollama_report_model == "current-report-model"


def test_florence_service_url_must_stay_on_loopback() -> None:
    with pytest.raises(ValidationError, match="FLORENCE_SERVICE_URL"):
        Settings(_env_file=None, florence_service_url="http://example.com:8765")


def test_private_compose_inference_addresses_require_explicit_mode() -> None:
    with pytest.raises(ValidationError, match="FLORENCE_SERVICE_URL"):
        Settings(_env_file=None, florence_service_url="http://florence:8765")
    settings = Settings(
        _env_file=None,
        inference_container_network=True,
        florence_service_url="http://florence:8765",
        ollama_base_url="http://ollama:11434",
    )
    assert settings.inference_container_network is True
    with pytest.raises(ValidationError, match="FLORENCE_SERVICE_URL"):
        Settings(_env_file=None, inference_container_network=True,
                 florence_service_url="http://example.com:8765")
    with pytest.raises(ValidationError, match="OLLAMA_ALLOW_REMOTE"):
        Settings(_env_file=None, inference_container_network=True,
                 ollama_base_url="http://example.com:11434")


def test_legacy_ollama_timeout_configures_both_generation_stages(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("OLLAMA_VISION_TIMEOUT_SECONDS", raising=False)
    monkeypatch.delenv("OLLAMA_REPORT_TIMEOUT_SECONDS", raising=False)
    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "90")

    settings = Settings(_env_file=None)

    assert settings.ollama_vision_timeout_seconds == 90.0
    assert settings.ollama_report_timeout_seconds == 90.0


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("yolo_confidence_threshold", -0.01),
        ("yolo_confidence_threshold", 1.01),
        ("max_upload_size", 0),
    ],
)
def test_invalid_ai_configuration_is_rejected(field: str, value: object) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **{field: value})


def test_remote_ollama_requires_explicit_opt_in() -> None:
    with pytest.raises(ValidationError, match="OLLAMA_ALLOW_REMOTE"):
        Settings(_env_file=None, ollama_base_url="http://ollama.internal:11434")

    settings = Settings(
        _env_file=None,
        ollama_base_url="http://ollama.internal:11434",
        ollama_allow_remote=True,
    )

    assert settings.ollama_base_url == "http://ollama.internal:11434"


def test_cors_wildcard_is_rejected() -> None:
    settings = Settings(_env_file=None, cors_allowed_origins="*")

    with pytest.raises(ValueError, match="wildcard"):
        settings.allowed_cors_origins
