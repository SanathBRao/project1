import os
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Database (Defaults to SQLite for local dev, PostgreSQL for cloud)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./stms.db")

    # JWT
    SECRET_KEY: str = os.getenv("JWT_SECRET", os.getenv("SECRET_KEY", "stms-karnataka-smart-traffic-jwt-key-2026"))
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # Server Port & Host
    PORT: int = int(os.getenv("PORT", "8000"))
    HOST: str = os.getenv("HOST", "0.0.0.0")

    # MQTT
    MQTT_HOST: str = os.getenv("MQTT_HOST", "localhost")
    MQTT_PORT: int = int(os.getenv("MQTT_PORT", "1883"))
    MQTT_USERNAME: str = os.getenv("MQTT_USERNAME", "")
    MQTT_PASSWORD: str = os.getenv("MQTT_PASSWORD", "")

    # App & CORS
    APP_ENV: str = os.getenv("APP_ENV", "production")
    ALLOWED_ORIGINS: str = os.getenv(
        "ALLOWED_ORIGINS",
        os.getenv("CORS_ORIGIN", "*")
    )

    @property
    def origins_list(self) -> list[str]:
        if self.ALLOWED_ORIGINS == "*":
            return ["*"]
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]


settings = Settings()
