import os
from datetime import timedelta

from dotenv import load_dotenv

_BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(_BASE_DIR, ".env"))
load_dotenv(os.path.join(os.path.dirname(_BASE_DIR), ".env"))


def _normalize_db_url(url: str | None) -> str | None:
    if not url:
        return None
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


class BaseConfig:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-change-in-production")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "dev-jwt-secret-change-in-production")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)
    JWT_TOKEN_LOCATION = ["headers", "cookies"]
    JWT_COOKIE_CSRF_PROTECT = True
    JWT_COOKIE_SAMESITE = "Lax"

    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]

    RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")
    LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO")

    LANGUAGETOOL_API_URL = os.environ.get(
        "LANGUAGETOOL_API_URL", "https://api.languagetool.org/v2/check"
    )
    LLM_API_KEY = os.environ.get("LLM_API_KEY", "")
    LLM_API_BASE_URL = os.environ.get(
        "LLM_API_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/"
    )
    LLM_MODEL = os.environ.get("LLM_MODEL", "gemini-3.5-flash-lite")


class DevelopmentConfig(BaseConfig):
    DEBUG = True
    JWT_COOKIE_SECURE = False
    STORAGE_MODE = os.environ.get("STORAGE_MODE", "local")
    LOCAL_STORAGE_PATH = os.environ.get("LOCAL_STORAGE_PATH", "storage")
    SQLALCHEMY_DATABASE_URI = _normalize_db_url(
        os.environ.get("DATABASE_URL")
    ) or "sqlite:///inkcircle_dev.db"


class TestingConfig(BaseConfig):
    TESTING = True
    JWT_COOKIE_SECURE = False
    JWT_COOKIE_CSRF_PROTECT = False
    STORAGE_MODE = "memory"
    LOCAL_STORAGE_PATH = ""
    SQLALCHEMY_DATABASE_URI = os.environ.get("TEST_DATABASE_URL", "sqlite:///:memory:")
    RATELIMIT_ENABLED = False


class ProductionConfig(BaseConfig):
    DEBUG = False
    STORAGE_MODE = "database"
    LOCAL_STORAGE_PATH = ""
    JWT_COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "true").lower() == "true"
    JWT_COOKIE_SAMESITE = "None" if JWT_COOKIE_SECURE else "Lax"
    SQLALCHEMY_DATABASE_URI = _normalize_db_url(os.environ.get("DATABASE_URL"))


CONFIG_MAP = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
