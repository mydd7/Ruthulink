import os
from dataclasses import dataclass

@dataclass
class Settings:
    app_env: str = os.getenv("APP_ENV", "development")
    database_url: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./rythulink.db")
    redis_url: str = os.getenv("REDIS_URL", "")
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-only-change-me")
    jwt_expire_days: int = int(os.getenv("JWT_EXPIRE_DAYS", "7"))
    upload_dir: str = os.getenv("UPLOAD_DIR", "./uploads")
    admin_phones: str = os.getenv("ADMIN_PHONES", "9000000099")
    payment_adapter: str = os.getenv("PAYMENT_ADAPTER", "off")  # off|razorpay|cashfree
    min_version: str = os.getenv("APP_MIN_VERSION", "1.0.0")
    latest_version: str = os.getenv("APP_LATEST_VERSION", "1.0.0")
    rate_limit_per_minute: int = int(os.getenv("RATE_LIMIT_PER_MINUTE", "600"))
    cors_origins: str = os.getenv("CORS_ORIGINS", "*")

    @property
    def is_dev(self): return self.app_env == "development"

settings = Settings()
