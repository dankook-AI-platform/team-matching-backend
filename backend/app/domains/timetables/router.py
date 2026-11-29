from fastapi import APIRouter, Depends, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.ai.gemini_recognizer import GeminiTimetableRecognizer
from app.core.auth import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.timetables import service
from app.domains.timetables.schemas import ParseResultOut, TimetableIn, TimetableOut
from app.models import User

router = APIRouter(prefix="/timetables", tags=["timetables"])


def get_recognizer_factory():
    """테스트에서 가짜 인식기로 바꿔 끼우는 지점."""
    return GeminiTimetableRecognizer


@router.post("/parse", response_model=ApiResponse[ParseResultOut], summary="시간표 이미지 인식 (저장 안 함)")
async def parse_timetable(
    image: UploadFile,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    recognizer_factory=Depends(get_recognizer_factory),
):
    data = await image.read(get_settings().max_image_bytes + 1)  # Content-Length 없는 요청도 한도+1까지만 읽는다
    # AI 응답을 기다리는 동안 다른 요청을 막지 않게 별도 스레드에서 돈다
    return ok(await run_in_threadpool(service.parse_image, db, recognizer_factory, data))


@router.get("/me", response_model=ApiResponse[TimetableOut], summary="내 시간표 조회")
def get_my_timetable(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_my_timetable(db, user))


@router.put("/me", response_model=ApiResponse[TimetableOut], summary="확인한 시간표 저장 (전체 교체)")
def save_my_timetable(body: TimetableIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.save_my_timetable(db, user, body))
