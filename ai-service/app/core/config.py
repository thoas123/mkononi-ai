
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "Mkononi AI Response Engine"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"

    BACKEND_API_URL: str = "http://localhost:5000/api"
    AI_SERVICE_API_KEY: str = ""

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-6-luna"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
