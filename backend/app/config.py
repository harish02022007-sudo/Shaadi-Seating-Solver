from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Shaadi Seating Solver API"
    app_env: str = "development"
    log_level: str = "INFO"

    data_backend: str = "local"  # "local" | "dynamodb"
    local_store_path: str = "data/local_store.json"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # AWS settings (no hardcoded credentials — rely on IAM / environment)
    aws_region: str = "ap-south-1"
    dynamodb_table_name: str = "shaadi-seating-solver"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_local_store(self) -> Path:
        p = Path(self.local_store_path)
        if not p.is_absolute():
            return Path(__file__).resolve().parent.parent / p
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
