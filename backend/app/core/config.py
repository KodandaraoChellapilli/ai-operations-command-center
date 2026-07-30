from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "AI Operations Command Center API"
    environment: str = "development"
    app_version: str = "1.0.0"
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    database_url: str = "postgresql+psycopg2://postgres:postgres@postgres:5432/ai_operations"
    vector_database_url: str = "http://vector-db:6333"
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"
    jwt_secret: str = "change-me-to-a-32-plus-char-secret"
    jwt_expiration_minutes: int = 60
    documents_storage_path: str = str(Path("storage") / "documents")
    embedding_dimensions: int = 256
    chunk_size: int = 800
    chunk_overlap: int = 120
    max_upload_size_bytes: int = 10 * 1024 * 1024

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
