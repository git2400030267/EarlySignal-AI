import pytest
from pydantic import ValidationError

from app.config import Settings


def test_production_rejects_known_demo_tokens():
    with pytest.raises(ValidationError, match="Production requires"):
        Settings(app_env="production")


def test_production_requires_unique_long_staff_tokens():
    with pytest.raises(ValidationError, match="must be unique"):
        Settings(
            app_env="production",
            staff_advisor_token="a" * 40,
            staff_support_token="a" * 40,
            staff_admin_token="c" * 40,
            cors_origins="https://early.example",
        )


def test_production_requires_explicit_https_cors_origins():
    with pytest.raises(ValidationError, match="must use HTTPS"):
        Settings(
            app_env="production",
            staff_advisor_token="a" * 40,
            staff_support_token="b" * 40,
            staff_admin_token="c" * 40,
            cors_origins="http://early.example",
        )


def test_production_accepts_distinct_long_tokens_and_https_origin():
    settings = Settings(
        app_env="production",
        staff_advisor_token="advisor-secret-" + "a" * 40,
        staff_support_token="support-secret-" + "b" * 40,
        staff_admin_token="admin-secret-" + "c" * 40,
        cors_origins="https://early.example",
    )

    assert settings.cors_origin_list == ["https://early.example"]
