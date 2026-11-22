from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./local.db"
    supabase_url: str = ""  # https://<프로젝트>.supabase.co, 로그인 토큰 공개키 검증용
    supabase_jwt_secret: str = ""  # 예전 HS256 방식 프로젝트만. 비워 두면 HS256 토큰은 거부
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite,gemini-3.5-flash"  # 앞에서부터 시도, 과부하면 다음
    gemini_timeout_seconds: float = 30.0  # 모델 하나당
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    max_image_bytes: int = 10 * 1024 * 1024
    matching_time_limit_seconds: float = 10.0

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
