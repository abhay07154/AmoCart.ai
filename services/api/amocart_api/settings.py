from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Environment variables share the AMOCART_ prefix with the legacy Flask app."""

    model_config = SettingsConfigDict(env_prefix="AMOCART_", extra="ignore")

    catalog: Path | None = Field(default=None, description="Catalog JSON. Defaults to the bundled demo catalog.")
    archive: Path | None = Field(default=None, description="Optional historical archive JSON.")
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    log_level: str = "INFO"

    @field_validator("catalog", "archive", mode="before")
    @classmethod
    def blank_is_unset(cls, value):
        """The legacy app treats an empty variable as unset, so this one does too."""
        return None if value in ("", None) else value

    @property
    def catalog_path(self) -> Path:
        return self.catalog or REPO_ROOT / "data" / "demo_catalog.json"
