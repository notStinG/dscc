import os

from dotenv import load_dotenv

load_dotenv()


def _database_url():
    url = os.environ.get("DATABASE_URL", "sqlite:///dev.db")
    # Neon gives postgres:// or postgresql://. requirements.txt installs psycopg 3,
    # so tell SQLAlchemy to use it (plain postgresql:// means psycopg2, not installed).
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
    return url


def _csv_env(name, default):
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]

def _secret_key():
    key = os.environ.get("SECRET_KEY")
    if not key:
        # Fine on your laptop. On Render, set SECRET_KEY, or anyone could forge login tokens.
        print("WARNING: SECRET_KEY is not set, using an insecure development key.")
        key = "dev-only-insecure-key"
    return key

class Config:
    SECRET_KEY = _secret_key()
    SQLALCHEMY_DATABASE_URI = _database_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}
    ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY")

    CORS_ORIGINS = _csv_env(
        "CORS_ORIGINS",
        "https://notsting.github.io,http://localhost:5173,http://127.0.0.1:5173",
    )
    AI_RATE_LIMIT = os.environ.get("AI_RATE_LIMIT", "10 per hour")
