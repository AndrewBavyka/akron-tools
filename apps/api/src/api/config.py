from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Корень репозитория: config.py лежит в apps/api/src/api/ → пять уровней вверх.
_REPO_ROOT = Path(__file__).resolve().parents[4]
_DEFAULT_REGISTRY_PATH = str(_REPO_ROOT / "tools" / "registry.json")


class Settings(BaseSettings):
    """Конфигурация приложения. Значения берутся из окружения / .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    env: str = "dev"  # dev | staging | prod
    api_host: str = "0.0.0.0"  # noqa: S104 — bind на все интерфейсы намеренно (контейнер)
    api_port: int = 8000

    database_url: str
    redis_url: str = "redis://localhost:6379/0"

    minio_endpoint: str = "localhost:9000"
    minio_access_key: str
    minio_secret_key: str
    minio_bucket: str = "browserytools-files"
    minio_secure: bool = False

    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"

    max_upload_size_mb: int = 100
    file_ttl_hours: int = 2

    # Реестр drop-in инструментов: JSON, который генерит tools/scripts/generate.py.
    # Дефолт — файл в репозитории (dev); в контейнере монтируется/переопределяется env.
    registry_path: str = _DEFAULT_REGISTRY_PATH

    cors_origins: list[str] = ["http://localhost:5173"]

    # Аналитика / rate limiting.
    rate_limit_enabled: bool = True
    analytics_events_rate_limit: str = "100/minute"
    analytics_errors_rate_limit: str = "50/minute"

    log_level: str = "INFO"
    log_format: str = "json"  # json | console


settings = Settings()
