from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env."""

    app_name: str = "Tender Analiz"
    database_url: str = "sqlite:///./tender_analiz.db"
    sync_interval_minutes: int = 15
    enable_scheduler: bool = True
    telegram_bot_token: str = ""
    telegram_chat_id: str = ""
    request_timeout_seconds: float = 15.0

    # Integration with Desktop/Tender (TenderReestr)
    reestr_url: str = "http://127.0.0.1:3000"
    reestr_username: str = ""
    reestr_password: str = ""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
