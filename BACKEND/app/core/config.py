from functools import lru_cache
import json
from typing import Annotated, List, Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

INSECURE_SECRET_PREFIXES = ("change-me", "dev-only", "replace-with")


class Settings(BaseSettings):
    # App
    APP_NAME: str = "Project Management Platform"
    APP_ENV: str = "development"  # development | testing | production
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # Database
    DATABASE_URL: str = "mysql+pymysql://root:root@localhost:3306/pm_platform?charset=utf8mb4"

    # JWT
    SECRET_KEY: str = "MYSECRETKEY"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Auth cookie
    COOKIE_NAME: str = "access_token"
    COOKIE_SECURE: bool = False  # must be true in production (HTTPS only)
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    # CORS: comma-separated in the environment. NoDecode stops pydantic-settings
    # from trying to JSON-parse the value before our validator splits it.
    CORS_ORIGINS: Annotated[List[str], NoDecode] = ["http://localhost:3000" , "http://127.0.0.1:3000"]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value):
        if isinstance(value, str):
            return json.loads(value)
        return value

    # Authorization
    POLICY_FILE: str = "app/authorization/policies.yaml"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @model_validator(mode="after")
    def reject_insecure_production_settings(self):
        if self.is_production and (
            self.SECRET_KEY.startswith(INSECURE_SECRET_PREFIXES)
            or len(self.SECRET_KEY) < 32
        ):
            raise ValueError("SECRET_KEY must be a random value of 32+ characters in production")
        if self.is_production and not self.COOKIE_SECURE:
            raise ValueError("COOKIE_SECURE must be true in production")
        if self.COOKIE_SAMESITE == "none" and not self.COOKIE_SECURE:
            raise ValueError("COOKIE_SAMESITE=none requires COOKIE_SECURE=true")
        return self

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()