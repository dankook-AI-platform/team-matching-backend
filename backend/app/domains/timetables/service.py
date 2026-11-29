import hashlib

from sqlalchemy.orm import Session

from app.ai.timetable_recognizer import TimetableRecognizer
from app.domains.timetables import repository
from app.domains.timetables.image_check import detect_mime_type
from app.domains.timetables.schemas import DraftEntry, ParseResultOut, TimetableEntryOut, TimetableIn, TimetableOut
from app.domains.timetables.block_aligner import align
from app.domains.timetables.block_detector import detect
from app.domains.timetables.validator import mark_overlaps, to_draft_entries
from app.domains.users import repository as user_repo
from app.matching.common.availability import free_slots
from app.matching.common.timegrid import ALL_DAYS
from app.models import TimetableEntry, User


PARSE_VERSION = "v4"  # 인식 방식이 바뀌면 올려서 예전 캐시를 쓰지 않게 한다


def parse_image(db: Session, recognizer_factory, image: bytes) -> ParseResultOut:
    """이미지 → 초안. 저장하지 않는다. 원본 이미지는 메모리에서만 쓰고 버린다.

    글자는 AI가 읽고, 시간은 픽셀로 찾은 블록 위치로 계산한다. 블록을 못 찾으면 AI 값만 쓴다.
    """
    mime_type = detect_mime_type(image)
    digest = hashlib.sha256(PARSE_VERSION.encode() + image).hexdigest()

    cached = repository.get_cached_parse(db, digest)
    if cached is not None:
        return ParseResultOut(**cached, from_cache=True)

    recognizer: TimetableRecognizer = recognizer_factory()
    recognized = recognizer.recognize(image, mime_type)
    entries = _align_with_blocks(image, recognized) or to_draft_entries(recognized)
    mark_overlaps(entries)
    entries.sort(key=_entry_order)
    result = {"semester": recognized.semester, "entries": entries}
    repository.save_cached_parse(db, digest, result)
    db.commit()
    return ParseResultOut(semester=result["semester"], entries=[DraftEntry(**e) for e in result["entries"]], from_cache=False)


def _align_with_blocks(image: bytes, recognized) -> list[dict] | None:
    try:
        detection = detect(image)
    except (OSError, ValueError):  # 이미지를 열 수 없으면 AI 값만 쓴다
        return None
    if not _detection_agrees(detection, recognized):
        return None
    return align(detection, recognized)


def _detection_agrees(detection, recognized) -> bool:
    """픽셀로 찾은 블록·눈금이 AI가 읽은 것과 크게 어긋나면(다크 모드의 큰 글씨, 격자선이 블록을 가르는 캡처 등) 쓰지 않는다.

    이런 경우 픽셀 보정이 블록을 잘게 쪼개 이름 없는 칸이 쏟아지므로, AI 값이 더 정확하다.
    """
    boxed = sum(1 for b in recognized.blocks if b.box_2d)
    if boxed and len(detection.blocks) > max(boxed * 1.5, boxed + 3):
        return False
    labels = sorted(h.y for h in recognized.hour_labels)
    grid = detection.hour_grid
    if grid and len(labels) >= 2:
        gaps = sorted(b - a for a, b in zip(labels, labels[1:]))
        ai_spacing = gaps[len(gaps) // 2] / 1000 * detection.size[1]  # 0~1000 비율 → 픽셀
        if ai_spacing > 0 and not 0.75 <= grid.spacing / ai_spacing <= 1.33:
            return False
    return True


def _entry_order(entry: dict) -> tuple:
    day = ALL_DAYS.index(entry["day"]) if entry["day"] in ALL_DAYS else len(ALL_DAYS)
    return day, entry["start"] or "99:99"


def get_my_timetable(db: Session, user: User) -> TimetableOut:
    entries = [TimetableEntryOut.model_validate(e, from_attributes=True) for e in repository.list_entries(db, user.id)]
    return TimetableOut(semester=user.timetable_semester, share_consent=user.share_consent, entries=entries)


def save_my_timetable(db: Session, user: User, body: TimetableIn) -> TimetableOut:
    """학생이 확인한 시간표 저장 (전체 교체). 이 시점부터 확정 데이터로 쓴다."""
    rows = [TimetableEntry(user_id=user.id, **e.model_dump()) for e in body.entries]
    repository.replace_entries(db, user.id, rows)
    user.timetable_semester = body.semester
    user.share_consent = body.share_consent
    db.commit()
    return get_my_timetable(db, user)


def free_slots_by_user(db: Session, user_ids: list[str]) -> tuple[dict[str, frozenset[int]], set[str]]:
    """매칭·회의 추천용 가용 시간. 시간표가 없는 사용자는 모든 시간이 빈 것으로 보고(남는 자리에 배정) 따로 알려 준다."""
    busy: dict[str, list[tuple[str, str, str]]] = {u: [] for u in user_ids}
    with_timetable = set()
    for e in repository.list_entries_for(db, user_ids):
        busy[e.user_id].append((e.day, e.start, e.end))
        with_timetable.add(e.user_id)
    for b in user_repo.list_busy_intervals_for(db, user_ids):
        busy[b.user_id].append((b.day, b.start, b.end))
    free = {u: free_slots(items) for u, items in busy.items()}
    return free, set(user_ids) - with_timetable
