import os
import tempfile

_db_dir = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_db_dir}/test.db"
os.environ["SUPABASE_JWT_SECRET"] = "test-secret"
os.environ["MATCHING_TIME_LIMIT_SECONDS"] = "5"

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


os.environ["SUPABASE_URL"] = "https://test.supabase.co"
os.environ["GEMINI_API_KEY"] = ""


def auth(user_id: str, name: str | None = None, email: str | None = None) -> dict:
    token = jwt.encode(
        {"sub": user_id, "aud": "authenticated", "email": email, "user_metadata": {"name": name or user_id}},
        "test-secret",
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
