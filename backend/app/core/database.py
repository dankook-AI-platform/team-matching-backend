from collections.abc import Iterator
from urllib.parse import unquote

from sqlalchemy import URL, create_engine, inspect, make_url, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def _make_engine(url: str):
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False})
    return create_engine(_postgres_url(url), pool_pre_ping=True)


def _postgres_url(url: str) -> URL:
    """Supabase 주소를 그대로 붙여 넣어도 되게: psycopg 드라이버 지정, 비밀번호 속 @ 등 특수문자 처리."""
    scheme, rest = url.split("://", 1)
    userinfo, hostinfo = rest.rsplit("@", 1)
    username, _, password = userinfo.partition(":")
    parsed = make_url(f"postgresql+psycopg://{hostinfo}")
    return parsed.set(username=unquote(username), password=unquote(password) or None)


engine = _make_engine(get_settings().database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _add_missing_columns() -> None:
    """이미 있는 테이블에 새로 생긴 열만 nullable로 붙인다 (create_all은 기존 테이블을 바꾸지 않음)."""
    existing = inspect(engine)
    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            if not existing.has_table(table.name):
                continue
            present = {c["name"] for c in existing.get_columns(table.name)}
            for column in table.columns:
                if column.name not in present:
                    ddl = column.type.compile(engine.dialect)
                    conn.execute(text(f'ALTER TABLE "{table.name}" ADD COLUMN "{column.name}" {ddl}'))


def create_tables() -> None:
    # shortcut: 테이블 생성만 하고 변경 이력은 없음, 배포 DB에 스키마 변경이 생기면 Alembic 도입
    import app.models  # noqa: F401  모든 모델을 Base에 등록

    Base.metadata.create_all(engine)
    _add_missing_columns()
    if engine.dialect.name == "postgresql":
        # Supabase는 public 테이블을 웹 공개키로 직접 접근할 수 있게 열어 둔다. RLS만 켜고 정책을 안 두면 서버(관리자 계정) 외에는 막힌다.
        with engine.begin() as conn:
            for table in Base.metadata.sorted_tables:
                conn.execute(text(f'ALTER TABLE "{table.name}" ENABLE ROW LEVEL SECURITY'))
