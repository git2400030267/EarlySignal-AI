from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, model_validator


class Settings(BaseSettings):
    app_env: Literal["development", "production"] = "development"
    app_name: str = "EarlySignal AI API"
    api_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./earlysig.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"
    alert_individual_decline_pp: float = Field(default=15.0, gt=0, le=100)
    alert_high_individual_decline_pp: float = Field(default=25.0, gt=0, le=100)
    alert_combined_indicator_decline_pp: float = Field(default=10.0, gt=0, le=100)
    alert_combined_min_indicators: int = Field(default=2, ge=2, le=3)
    alert_combined_total_decline_pp: float = Field(default=30.0, gt=0, le=300)
    alert_high_combined_indicator_decline_pp: float = Field(default=15.0, gt=0, le=100)
    alert_high_combined_total_decline_pp: float = Field(default=40.0, gt=0, le=300)
    staff_advisor_token: str = "demo-advisor-token"
    staff_support_token: str = "demo-support-token"
    staff_admin_token: str = "demo-admin-token"
    seed_demo_scenarios: bool = True

    @model_validator(mode="after")
    def validate_production_secrets(self):
        if self.app_env == "production":
            tokens = [self.staff_advisor_token, self.staff_support_token, self.staff_admin_token]
            known_defaults = {"demo-advisor-token", "demo-support-token", "demo-admin-token"}
            if any(token in known_defaults or len(token) < 32 for token in tokens):
                raise ValueError("Production requires three unique staff tokens of at least 32 characters")
            if len(set(tokens)) != len(tokens):
                raise ValueError("Production staff tokens must be unique")
            origins = self.cors_origin_list
            if not origins or "*" in origins:
                raise ValueError("Production CORS_ORIGINS must list explicit frontend origins")
            if any(not origin.startswith("https://") for origin in origins):
                raise ValueError("Production CORS_ORIGINS must use HTTPS")
        return self

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
