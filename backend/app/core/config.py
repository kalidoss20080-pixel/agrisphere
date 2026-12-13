import os
from functools import lru_cache
from typing import List
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ENVIRONMENT: str = "development"
    APP_NAME: str = "AgriSphere"
    APP_VERSION: str = "1.0.0"

    # Database: PostgreSQL (Supabase) in production, local SQLite fallback in dev
    DATABASE_URL: str = "sqlite:///./agrisphere.db"

    # JWT Security
    JWT_SECRET: str = "agrisphere-dev-only-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # External AI
    AI_PROVIDER: str = "gemini"
    AI_API_KEY: str = ""
    AI_MODEL: str = "gemini-2.5-flash"

    # Weather (OpenWeatherMap optional; Open-Meteo used as live fallback)
    WEATHER_API_KEY: str = ""

    # Market Data
    MARKET_DATA_API_KEY: str = ""

    # Object Storage (Supabase Storage)
    STORAGE_URL: str = ""
    STORAGE_ACCESS_KEY: str = ""
    STORAGE_SECRET_KEY: str = ""
    STORAGE_BUCKET: str = "agrisphere-media"

    # Limits & Uploads
    RATE_LIMIT_PER_MINUTE: int = 120
    MAX_UPLOAD_MB: int = 8
    LOCAL_UPLOAD_DIR: str = "uploads"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if not value:
            return "sqlite:///./agrisphere.db"
        if value.startswith("postgres://"):
            return value.replace("postgres://", "postgresql+psycopg://", 1)
        if value.startswith("postgresql://") and "+psycopg" not in value:
            return value.replace("postgresql://", "postgresql+psycopg://", 1)
        return value

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def is_postgres(self) -> bool:
        return self.DATABASE_URL.startswith("postgresql")

    def validate_startup(self) -> List[str]:
        """Return startup warnings; raise ValueError if production config is unsafe."""
        warnings: List[str] = []
        if self.ENVIRONMENT.lower() == "production":
            if "dev-only" in self.JWT_SECRET or "change-this" in self.JWT_SECRET or len(self.JWT_SECRET) < 16:
                raise ValueError("JWT_SECRET must be set to a secure random string (>=16 chars) in production.")
            if not self.is_postgres:
                warnings.append("DATABASE_URL is not PostgreSQL; configure Supabase PostgreSQL for persistent production data.")
        if not self.AI_API_KEY:
            warnings.append("AI_API_KEY not configured: Crop disease vision & AI Advisor run in labelled Demonstration Mode.")
        if not self.WEATHER_API_KEY:
            warnings.append("WEATHER_API_KEY not configured: Using live Open-Meteo API with labelled demo fallback if offline.")
        if not self.MARKET_DATA_API_KEY:
            warnings.append("MARKET_DATA_API_KEY not configured: Market Intelligence serves labelled demonstration datasets.")
        if not (self.STORAGE_URL and (self.STORAGE_ACCESS_KEY or self.STORAGE_SECRET_KEY)):
            warnings.append("Cloud object storage not configured: Using local uploads fallback (ephemeral on free PaaS).")
        return warnings

    def integration_status(self) -> list[dict]:
        """Non-secret integration status report for Admin Command Centre."""
        return [
            {
                "name": "PostgreSQL Database",
                "key": "DATABASE_URL",
                "configured": self.is_postgres,
                "mode": "live" if self.is_postgres else "local_sqlite",
                "details": "Connected to PostgreSQL" if self.is_postgres else "Using local SQLite (set DATABASE_URL for Supabase PostgreSQL)",
                "docs_hint": "Obtain connection string from Supabase Project Settings -> Database.",
            },
            {
                "name": "AI Vision & Advisor",
                "key": "AI_API_KEY",
                "configured": bool(self.AI_API_KEY),
                "mode": "live" if self.AI_API_KEY else "demo",
                "details": f"Provider: {self.AI_PROVIDER} ({self.AI_MODEL})" if self.AI_API_KEY else "Labelled Demonstration Mode active",
                "docs_hint": "Get a Gemini API key from Google AI Studio (aistudio.google.com/apikey).",
            },
            {
                "name": "Weather Intelligence",
                "key": "WEATHER_API_KEY",
                "configured": True,
                "mode": "live_owm" if self.WEATHER_API_KEY else "live_open_meteo",
                "details": "OpenWeatherMap API configured" if self.WEATHER_API_KEY else "Live Open-Meteo API active (no key required; optional WEATHER_API_KEY for OWM)",
                "docs_hint": "Optional: Get an API key from openweathermap.org/api.",
            },
            {
                "name": "Market Data Feed",
                "key": "MARKET_DATA_API_KEY",
                "configured": bool(self.MARKET_DATA_API_KEY),
                "mode": "live" if self.MARKET_DATA_API_KEY else "demo",
                "details": "External market feed configured" if self.MARKET_DATA_API_KEY else "Labelled Demonstration Market Dataset active",
                "docs_hint": "Obtain an Agmarknet / data.gov.in API key to enable live mandi feeds.",
            },
            {
                "name": "Managed Object Storage",
                "key": "STORAGE_URL",
                "configured": bool(self.STORAGE_URL and (self.STORAGE_ACCESS_KEY or self.STORAGE_SECRET_KEY)),
                "mode": "live" if (self.STORAGE_URL and (self.STORAGE_ACCESS_KEY or self.STORAGE_SECRET_KEY)) else "local_fallback",
                "details": f"Supabase Storage bucket '{self.STORAGE_BUCKET}'" if self.STORAGE_URL else "Local filesystem storage fallback",
                "docs_hint": "Configure STORAGE_URL, STORAGE_SECRET_KEY (service role), and STORAGE_BUCKET from Supabase Storage.",
            },
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
