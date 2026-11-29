# 팀플 매칭 플랫폼 백엔드

시간표 캡처 한 장으로 공강이 잘 맞는 팀을 편성하고 회의 시간을 추천하는 서버.

- Python 3.11 / FastAPI / SQLAlchemy / PostgreSQL(Supabase)
- 시간표 인식: Gemini API(글자 읽기) + 픽셀 분석(블록·시간 계산)
- 팀 편성: 유사도 + OR-Tools CP-SAT (AI가 아닌 최적화 엔진)

## 실행

```bash
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env          # 값 채우기
uvicorn app.main:app --reload
```

- API 문서(자동 생성): http://localhost:8000/docs
- 테스트: `pytest`
- `.env`가 없으면 `local.db`(SQLite)로 동작한다. 실제 개발·배포는 `DATABASE_URL`에 PostgreSQL 주소를 넣는다.
- 수업·분반을 여는 관리자(교수자)는 `ADMIN_EMAILS`에 넣은 이메일, 또는 마이페이지에서 `PROFESSOR_CODE`를 입력해 인증한 계정이다(배포 설정 변경 없이 교수자를 늘릴 수 있다). 학생은 그 분반의 초대 코드로 참여하고, 분반에 속한 팀플은 분반 관리자와 참여 학생만 본다.
- 서버가 켜질 때 모델에 새로 생긴 열을 기존 테이블에 nullable로 붙인다(`core/database.py`). 열 이름 변경·삭제는 하지 않으므로 그런 변경이 생기면 Alembic을 도입한다.

## 폴더 구조

```
app/
  main.py                 앱 생성, 라우터 등록 (/api/v1)
  models.py               DB 테이블
  core/                   설정, DB 연결, 로그인 토큰 확인, 공통 응답·에러
  ai/                     시간표 인식 (인터페이스 + Gemini 구현)
  matching/               매칭 엔진 (DB를 모르는 순수 계산)
    common/               가용 시간, 유사도, 최적화, 회의 시간 추천
    recruit/              모집형: 신청자끼리 바로 최적화
    auto/                 자동형: 유사도로 초기 그룹 → 최적화
  domains/<도메인>/
    router.py             요청·응답만
    service.py            규칙과 흐름
    repository.py         DB 조회·저장
    schemas.py            입력·출력 형식
```

호출 방향은 `router → service → repository` 한 방향만 쓴다.

## 모집형 vs 자동형

| | 모집형 `recruit` | 자동형 `auto` |
|---|---|---|
| 대상 | 참여 신청한 학생 (`POST /projects/{id}/join`) | 같은 과목을 시간표에 저장하고 공유에 동의한 학생 전원 |
| 대상 선정 코드 | `domains/matching/participants.py` `recruit_participants` | 같은 파일 `auto_participants` |
| 편성 코드 | `matching/recruit/planner.py` | `matching/auto/planner.py` |
| 초기 그룹 | 없음 | 공강 유사도가 높은 학생끼리 |
| 시간표 없는 학생 | 모든 시간이 빈 것으로 보고 남는 자리에 배정 | 대상 아님 |

두 방식 모두 관리자(팀플 개설자)가 결과를 확인한 뒤 확정한다.

## 공통 응답 형식

```json
{ "success": true, "data": { } }
{ "success": false, "error": { "code": "NOT_FOUND", "message": "..." } }
```

## 매칭 규칙

- 월~금 09:00~21:00을 30분 칸으로 나누고, 수업과 개인 일정(알바·통학)을 뺀 칸이 가용 시간
- 팀 인원은 설정값을 넘지 않고 팀 간 차이는 최대 1명
- 공통 시간이 가장 적은 팀을 최대로 만드는 방향으로 배정, 같은 입력이면 같은 결과
- 역할 균형(선택): 팀플에 역할 항목(예: 개발·디자인·발표)을 정하면 학생이 하나씩 고르고, 공강 결과를 지킨 채로 팀마다 역할이 골고루 들어가게 다시 맞춘다 (30명 기준 약 13초)
- 회의 시간은 팀원 전원이 비는 연속 구간 중 최소 회의 시간(기본 60분) 이상, 긴 순서로 최대 5개
- 매칭은 서버 안에서 백그라운드로 실행. 서버가 재시작되면 진행 중이던 매칭은 `failed`로 바뀌므로 다시 시작하면 된다
- 학생에게는 다른 학생의 원본 시간표가 아니라 겹치는 시간만 보여 준다

## 시간표 인식

AI는 블록 길이를 눈대중으로 재서 끝 시간을 자주 틀린다. 그래서 역할을 나눈다.

| 단계 | 담당 | 파일 |
|---|---|---|
| 과목명·강의실·요일·시간 눈금 숫자, 블록의 대략 위치 | Gemini (`gemini-3.5-flash-lite`, 과부하 시 `gemini-3.5-flash`) | `ai/gemini_recognizer.py` |
| 색 블록 위치, 1시간 눈금선 간격 | 픽셀 분석 (AI 없음, 0.1초 이내) | `domains/timetables/block_detector.py` |
| 블록 ↔ 글자 짝짓기, 픽셀 → 시각 계산 (5분 단위) | 코드 | `domains/timetables/block_aligner.py` |
| 블록을 못 찾았을 때 AI 값만으로 초안 | 코드 | `domains/timetables/validator.py` |

- 실제 에브리타임 캡처 3장(라이트·다크·영어판, 블록 34개)에서 요일·시작·끝 시간·과목명 34/34 일치, 약 3~5초
- 인식 결과는 초안이며, `PUT /timetables/me`로 학생이 저장해야 확정
- `needs_review: true`: 과목명·강의실·요일을 못 읽음, 캡처 아래에서 잘린 블록, 시간표 밖에 적힌 과목(시간 없는 온라인 강의), 겹치는 수업
- 원본 이미지는 저장하지 않음, 같은 이미지는 해시로 캐시해서 다시 분석하지 않음
- Gemini 과부하(5xx)면 1.5초 뒤 한 바퀴 더 시도, 그래도 실패하면 502 `AI_RECOGNITION_FAILED` (웹에서 재시도·직접 입력 안내)
- 10MB를 넘는 요청은 본문을 받기 전에 413 `REQUEST_TOO_LARGE`
- 전제: 흰색·검은색 바탕 위에 색 블록이 그려진 주간 시간표. 이 형태가 아니면 AI 값만 쓰고 확인 필요로 표시
