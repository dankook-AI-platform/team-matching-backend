from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import SessionLocal, create_tables
from app.core.errors import register_body_limit, register_error_handlers
from app.domains.matching.router import router as matching_router
from app.domains.matching.service import fail_interrupted_runs
from app.domains.projects.router import router as projects_router
from app.domains.reviews.router import router as reviews_router
from app.domains.sections.router import router as sections_router
from app.domains.teams.router import router as teams_router
from app.domains.timetables.router import router as timetables_router
from app.domains.users.router import router as users_router

API_PREFIX = "/api/v1"
MULTIPART_OVERHEAD_BYTES = 1024 * 1024  # 이미지 외 폼 경계·헤더 여유


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_tables()
    with SessionLocal() as db:
        fail_interrupted_runs(db)
    yield


app = FastAPI(title="Team Matching API", version="0.1.0", lifespan=lifespan)
# CORS보다 먼저 등록해야 안쪽에 놓여, 413 응답에도 CORS 헤더가 붙는다
register_body_limit(app, get_settings().max_image_bytes + MULTIPART_OVERHEAD_BYTES)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)
register_error_handlers(app)

for router in (users_router, timetables_router, sections_router, projects_router, matching_router, teams_router, reviews_router):
    app.include_router(router, prefix=API_PREFIX)


@app.get("/health", include_in_schema=False)
def health():
    return {"status": "ok"}
