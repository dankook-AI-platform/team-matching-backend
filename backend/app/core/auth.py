"""로그인 토큰 확인. 로그인 자체는 Supabase Auth가 하고, 서버는 받은 토큰만 검증한다.

- 기본: Supabase 공개키(JWKS, ES256/RS256)로 검증. SUPABASE_URL만 있으면 된다.
- 예전 방식(HS256 공유 비밀값)은 SUPABASE_JWT_SECRET을 넣었을 때만 받는다.

로그인 방식이 바뀌면 이 파일의 verify_token만 바꾸면 된다.
"""

from functools import lru_cache

import jwt
from fastapi import Depends, Header
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.errors import AppError
from app.models import User

_UNAUTHORIZED = AppError(401, "UNAUTHORIZED", "로그인이 필요합니다.")


@lru_cache
def _jwks_client() -> jwt.PyJWKClient:
    url = get_settings().supabase_url.rstrip("/")
    return jwt.PyJWKClient(f"{url}/auth/v1/.well-known/jwks.json", cache_keys=True)


def verify_token(token: str) -> dict:
    settings = get_settings()
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise _UNAUTHORIZED
            key = settings.supabase_jwt_secret
        elif alg in ("ES256", "RS256") and settings.supabase_url:
            key = _jwks_client().get_signing_key_from_jwt(token).key
        else:
            raise _UNAUTHORIZED
        return jwt.decode(token, key, algorithms=[alg], audience="authenticated")
    except jwt.PyJWTError as exc:
        raise _UNAUTHORIZED from exc


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise _UNAUTHORIZED
    claims = verify_token(authorization.removeprefix("Bearer "))

    user = db.get(User, claims["sub"])
    if user is None:
        meta = claims.get("user_metadata") or {}
        user = User(id=claims["sub"], display_name=meta.get("name") or claims.get("email") or "사용자")
        db.add(user)
        db.commit()
    email = claims.get("email")
    if email and user.email != email:  # 팀원 연락처로 보여 주기 위해 최신 이메일을 저장
        user.email = email
        db.commit()
    # 관리자(교수자): ADMIN_EMAILS에 있거나, 교수자 인증 코드로 승격된 사용자
    user.is_admin = (user.email or "").lower() in get_settings().admin_email_set or user.role == "professor"
    return user
