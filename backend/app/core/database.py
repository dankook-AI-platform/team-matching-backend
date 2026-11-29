import os
from collections.abc import Iterator
from urllib.parse import unquote

from sqlalchemy import URL, create_engine, inspect, make_url, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def _make_engine(url: str):
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False})
    if os.environ.get("VERCEL"):
        # 서버리스는 인스턴스가 여럿 떠서 각자 연결을 쥐고 있으면 Supabase 풀러 한도(15)가 금방 찬다. 요청마다 열고 바로 돌려준다.
        # prepare_threshold=None: Transaction pooler(6543)에서도 prepared statement 충돌이 없게
        return create_engine(_postgres_url(url), poolclass=NullPool, connect_args={"prepare_threshold": None})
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


def create_tables() -> None:
    """없는 테이블·열만 만든다. 서버가 켜질 때마다 불리므로 DB 왕복을 몇 번으로 줄였다.

    새로 생긴 열은 기존 테이블에 nullable로 붙인다 (create_all은 기존 테이블을 바꾸지 않음).
    """
    # shortcut: 열 추가만 하고 변경 이력은 없음, 열 이름 변경·삭제가 생기면 Alembic 도입
    import app.models  # noqa: F401  모든 모델을 Base에 등록

    with engine.begin() as conn:
        present = {table: {c["name"] for c in cols} for (_, table), cols in inspect(conn).get_multi_columns().items()}
        if any(t.name not in present for t in Base.metadata.sorted_tables):
            Base.metadata.create_all(conn)
        for table in Base.metadata.sorted_tables:
            for column in table.columns:
                if table.name in present and column.name not in present[table.name]:
                    ddl = column.type.compile(engine.dialect)
                    conn.execute(text(f'ALTER TABLE "{table.name}" ADD COLUMN "{column.name}" {ddl}'))
        if engine.dialect.name == "postgresql":
            # Supabase는 public 테이블을 웹 공개키로 직접 접근할 수 있게 열어 둔다. RLS만 켜고 정책을 안 두면 서버(관리자 계정) 외에는 막힌다.
            open_tables = set(conn.scalars(text(
                "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
                "WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity"
            )))
            for table in Base.metadata.sorted_tables:
                if table.name in open_tables:
                    conn.execute(text(f'ALTER TABLE "{table.name}" ENABLE ROW LEVEL SECURITY'))
