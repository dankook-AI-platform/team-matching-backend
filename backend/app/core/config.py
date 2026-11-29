from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./local.db"
    supabase_url: str = ""  # https://<프로젝트>.supabase.co, 로그인 토큰 공개키 검증용
    supabase_jwt_secret: str = ""  # 예전 HS256 방식 프로젝트만. 비워 두면 HS256 토큰은 거부
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite,gemini-3.5-flash"  # 앞에서부터 시도, 과부하면 다음
    gemini_timeout_seconds: float = 20.0  # 모델 하나당. 모델 2개면 최악 40초
    admin_emails: str = ""  # 수업을 열 수 있는 관리자(교수자) 이메일, 쉼표로 여러 개
    professor_code: str = ""  # 교수자가 마이페이지에서 입력하면 관리자가 되는 코드. 비우면 이 방법은 꺼진다
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    max_image_bytes: int = 10 * 1024 * 1024
    matching_time_limit_seconds: float = 10.0

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
