# 백엔드 API 연동 가이드

이 문서는 저장소의 FastAPI 라우터, 스키마 및 서비스 소스에서 확인한 계약입니다. 프론트엔드 기본 동작은 Mock이며 아래 API는 실행하지 않습니다.

## 공통 계약

- 앱 주소 앞에 `/api/v1`이 붙습니다. `GET /health`만 접두사 밖에 있으며 응답은 `{"status":"ok"}`입니다.
- 도메인 요청에는 `Authorization: Bearer <access_token>`을 넣습니다. 서버는 Supabase JWT를 검증하고 `sub`를 사용자 ID로 사용합니다. 첫 유효 토큰 요청 시 표시 이름을 메타데이터 `name` 또는 이메일에서 가져와 사용자 행을 만들 수 있습니다.
- 성공 응답은 `{success: true, data: ...}`입니다. 앱 오류는 `{success: false, error: {code, message, details?}}`이며 422 검증 오류의 `details` 항목에는 `field`, `message`가 들어갑니다. 공통으로 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 422 `VALIDATION_ERROR`를 처리합니다. 네트워크 오류, 비정상 JSON 또는 예상 밖 HTTP 응답은 별도로 처리하세요.
- 아래 확인된 도메인 라우터에는 Query Parameter가 없습니다. 표에서 본문이 비어 있는 요청은 JSON 본문을 보내지 않습니다. `project_id`, `run_id`, `team_id`는 정수 Path Parameter입니다. 운영자 권한은 해당 프로젝트의 `owner_id` 기준입니다.

## 확인된 엔드포인트

| 기능 | Method 및 전체 경로 | 권한·요청 | 성공 응답 및 주요 오류 | 연결 화면과 교체 지점 |
|---|---|---|---|---|
| 내 정보 | `GET /api/v1/users/me` | 인증 본인 | `UserOut` | 마이페이지·Header, `src/app/MockAuthProvider.jsx`의 `useMockAuth`와 `src/pages/MyPage.jsx` |
| 개인 일정 조회 | `GET /api/v1/users/me/busy-intervals` | 인증 본인 | `BusyIntervalOut[]` | 개인 일정·대시보드, `src/mocks/MockPersonalScheduleProvider.jsx`의 `useMockPersonalSchedules` |
| 개인 일정 저장 | `PUT /api/v1/users/me/busy-intervals` | 인증 본인, `{intervals: BusyIntervalIn[]}` 전체 교체 | `BusyIntervalOut[]`, 입력 오류 422 | `src/pages/BusyIntervalsPage.jsx`의 저장·삭제, `useMockPersonalSchedules().updateSchedules` |
| 이미지 인식 | `POST /api/v1/timetables/parse` | 인증, `multipart/form-data` 필드 `image` 1개 | `ParseResultOut`. 400 `IMAGE_EMPTY`, `IMAGE_FORMAT`, `IMAGE_TOO_LARGE`, `IMAGE_TOO_SMALL`. 413 `REQUEST_TOO_LARGE`, 502 `AI_RECOGNITION_FAILED`, 503 `AI_NOT_CONFIGURED` | 이미지 업로드, `src/timetable/useTimetableRecognition.js`의 `start`에서 `src/mocks/timetableRecognition.js`의 `recognizeTimetableMock` 교체 |
| 시간표 조회 | `GET /api/v1/timetables/me` | 인증 본인 | `TimetableOut` | 대시보드·내 시간표·마이페이지, `src/mocks/MockTimetableProvider.jsx`의 `useMockTimetable` |
| 시간표 및 공유 동의 저장 | `PUT /api/v1/timetables/me` | 인증 본인, `TimetableIn` 전체 교체 | `TimetableOut`, 입력 오류 422 | `src/pages/TimetableRecognitionResultPage.jsx`의 `persist`, `useMockTimetable().saveTimetable / updateTimetableEntries / setShareConsent` |
| 팀플 생성 | `POST /api/v1/projects` | 인증. 요청자 본인이 `owner_id`. `ProjectIn` | 201 `ProjectOut`, 입력 오류 422 | 관리자 팀플 생성, `src/pages/admin/AdminCreatePages.jsx`, `MockProjectParticipationProvider.jsx`의 `createProject` / `adminCourseService.js`의 `createMockProject` |
| 팀플 단건 조회 | `GET /api/v1/projects/{project_id}` | 인증. 현재 라우터에는 수강생 필터가 없음 | `ProjectOut`, 404 `NOT_FOUND` | 팀플 상세, `src/mocks/courseProjectService.js`의 `getJoinedProject`와 `src/pages/ProjectDetailPage.jsx` |
| 모집형 신청 | `POST /api/v1/projects/{project_id}/join` | 인증, 모집형 및 모집 중, 마감 전. 본문 없음 | `ProjectOut`. 400 `NOT_RECRUIT`, `RECRUIT_CLOSED`, 409 `ALREADY_JOINED`, 404 `NOT_FOUND` | 학생 팀플 상세, `courseProjectService.js`의 `applyForMockProject` / `useMockCourseProjects().applyToProject` |
| 모집형·자동형 매칭 실행 | `POST /api/v1/projects/{project_id}/matching-runs` | 프로젝트 소유자. 본문 없음. 저장된 프로젝트 조건 사용 | 202 `MatchingRunOut`. 400 `ALREADY_CONFIRMED`, `NOT_ENOUGH_PARTICIPANTS`, 403·404 | 관리자 매칭 설정, `MockProjectParticipationProvider.jsx`의 `startMatching`, `matchingService.js`의 `createMatchingRun` |
| 매칭 작업·편성안 조회 | `GET /api/v1/matching-runs/{run_id}` | 프로젝트 소유자 | `MatchingRunOut`, 403·404. 실패한 작업은 `status=failed` 및 `error_message` | 관리자 매칭 설정·결과, `AdminMatchingSettingsPage.jsx`, `AdminMatchingResultPages.jsx`. Provider의 타이머 및 조회 교체 |
| 매칭 최종 확정 | `POST /api/v1/matching-runs/{run_id}/confirm` | 프로젝트 소유자. `done`만 허용. 본문 없음 | `TeamOut[]`. 400 `ALREADY_CONFIRMED`, `RUN_NOT_DONE`, 403·404 | 관리자 결과 확인, Provider의 `confirmMatching` / `matchingService.js`의 `confirmMatchingRun` |
| 프로젝트의 확정 팀 | `GET /api/v1/projects/{project_id}/teams` | 인증. 소유자는 전체 확정 팀, 학생은 자기 팀 | `TeamOut[]`, 404 `NOT_FOUND` | 내 팀·팀플·대시보드, `courseProjectService.js`의 `getStudentCourseProjects`와 `teamService.js` |
| 확정 팀 단건 | `GET /api/v1/teams/{team_id}` | 팀원 또는 프로젝트 소유자 | `TeamOut`, 403·404 | `src/pages/TeamDetailPage.jsx`, `teamService.js`의 `getMyTeamSelection` |
| 팀 추천 구간 | `GET /api/v1/teams/{team_id}/meeting-slots` | 팀원 또는 프로젝트 소유자 | `MeetingSlot[]`, 403·404 | `src/components/TeamAvailability.jsx`와 `teamService.js`의 `getRecommendedSlots` |

## 스키마와 변환 지점

| 타입 | 확인된 서버 필드 | Mock 변환 및 UI 정책 |
|---|---|---|
| `UserOut` | `id: string, display_name, has_timetable, share_consent` | Mock 이메일 키와 `name`을 서버의 `id`, `display_name`으로 분리합니다. 로그인 이메일은 인증 SDK에서 읽습니다. 서버 사용자 응답에 역할이나 이메일, 학번, 소속이 없습니다. |
| `ParseResultOut` | `semester: string|null, entries: DraftEntry[], from_cache: bool`. 초안은 `course_name, day, start, end, room`이 null 가능하며 `needs_review: bool` 포함 | `src/layouts/TimetableRegistrationLayout.jsx`의 `receiveResult` 및 `createReviewDraft`로 변환합니다. 편집 ID, 원본 이미지 미리보기, 확인 여부는 UI 상태입니다. |
| `TimetableIn/Out` | `semester` 최대 20자 또는 null, `share_consent: bool`, `entries` 최대 100개. 각 항목 `course_name` 1~100자, `day, start, end`, `room` 최대 100자 또는 null. 조회 항목은 정수 `id` 포함 | `src/timetable/timetableValidation.js`의 `createTimetablePayload`로 UI 필드를 제거합니다. 전체 교체 후 서버에서 발급한 ID로 캐시를 갱신합니다. 공유 동의만 바꿀 때도 최신 시간표를 읽고 함께 전송해야 합니다. |
| `BusyIntervalIn/Out` | `label` 1~50자, `day, start, end`. 조회는 정수 `id` 포함 | `src/timetable/personalSchedule.js`에서 복수 요일을 개별 항목으로 확장합니다. Mock의 유형·메모·반복 그룹 복원은 서버 계약에 없습니다. 100개 제한은 시간표 항목에 적용됩니다. |
| 공통 시간 형식 | `MON`~`SUN`, 시분 형식 `HH:MM` 00:00~23:59, 종료가 시작보다 늦어야 함 | 매칭 격자는 별도로 월~금 09:00~21:00의 30분 슬롯입니다. 수업·개인 일정과 조금이라도 겹치는 슬롯을 사용 불가로 계산합니다. 입력 화면의 겹침 검사 외에 서버 저장 검증 정책도 확인하세요. |
| `ProjectIn/Out` | `title, course_name` 각 1~100자, `matching_type=recruit\|auto`, `team_size` 2~20, `min_meeting_minutes` 30~240 기본 60, `deadline` datetime 또는 null. 조회에 정수 `id`, 문자열 `owner_id`, `is_owner, status, applicant_count, joined` 추가. `status=open\|closed\|confirmed` | Mock의 `section_id`, 분반, 참여 관계는 별도입니다. `team_size`는 최대 인원입니다. `joined`는 모집형 신청 여부로 매핑합니다. 마감일 입력의 한국 시각은 offset이 있는 값으로 변환하세요. |
| `MatchingRunOut` | `id, project_id, matching_type, status, progress, error_message, teams`. 상태는 `queued\|running\|done\|failed\|confirmed`; 생성된 `ProposedTeam`은 `number, members, weekly_common_minutes, meeting_slots` | Mock에는 시작 시각, 대상·제외 명단, 조건 스냅샷이 추가됩니다. UI용 상태 라벨과 관리자 확정 여부를 분리하고 서버 `progress`가 있을 때만 사용합니다. |
| `TeamOut`, `MeetingSlot` | 팀 `id, number, members, weekly_common_minutes, meeting_slots`. 팀원 `user_id, display_name, has_timetable`. 구간 `day, start, end, minutes` | Mock의 `project_id, matching_run_id, common_windows`는 응답에 없습니다. 프로젝트별 조회 맥락을 유지하고 전체 공통시간 정보가 없을 때는 시간표의 데이터 없음 상태를 사용합니다. |

모집형은 신청자가 대상이며 시간표 미등록만으로 제외하지 않습니다. 자동형 백엔드는 공백과 대소문자를 정규화한 과목명과 공유 동의를 사용합니다. Mock은 이 조건에 명시적인 분반 참여를 추가합니다. 추천시간은 최소 분을 30분 슬롯 기준으로 올림하여 비교하고, 긴 연속 구간 우선·동률 시 이른 순서로 최대 5개를 반환합니다. 팀 배정 확정과 별개로 API 팀 조회의 가용시간은 최신 시간표·개인 일정으로 다시 계산됩니다. Mock은 실행 시 사용한 고정 예시를 조회합니다.

## 업로드·작업 상태·권한 연동 방식

1. **인증부터 교체**합니다. Supabase Auth로 회원가입·로그인·로그아웃을 연결하고 `/users/me`와 매핑합니다. API의 Bearer 토큰은 인증 SDK가 관리하고, 프론트엔드 로그나 별도 비밀번호 저장소는 사용하지 않습니다.
2. **공통 HTTP 처리와 본인 시간표·일정**을 연결합니다. 인터페이스는 현재 Hook·Provider의 동작을 유지하되 요청 중 상태와 취소, 401/403/404/422, 비동기 응답 순서를 처리합니다. `FormData`에 `image`를 추가하고 브라우저가 multipart 경계를 설정하게 합니다. 기본 파일 한도는 10 MiB, PNG·JPEG·WebP, 최소 각 200px, 최대 2천만 픽셀입니다. 서버의 전체 요청 한도는 기본 이미지 한도에 1 MiB를 더한 값입니다. 원본은 저장용 요청에 포함하지 않습니다.
3. **분반과 프로젝트 계약을 확정**한 뒤 목록·신청을 연결합니다. Mock 분반 데이터와 실제 프로젝트 소유 권한을 매핑하고 직접 주소 접근도 서버 권한으로 검증합니다. 시간표·일정 전체 교체 요청의 동시 수정과 오래된 응답으로 인한 덮어쓰기를 처리합니다.
4. **실행 → 조회 → 확정 → 확정 팀 조회**를 연결합니다. 실행 응답의 작업 ID만 폴링하고 페이지 이탈 시 폴링을 정리합니다. 소유자가 `done` 작업을 한 번 확정하면 학생의 팀 조회 캐시를 갱신합니다. 학생 화면은 소유자 전용 편성안 API 대신 확정 팀 또는 별도 합의한 학생용 상태 응답을 사용합니다.

현재 프론트엔드에 HTTP 클라이언트나 필수 환경 변수는 없습니다. 연동 단계에서 공개 설정용 `VITE_API_BASE_URL`을 도입할 수 있습니다. 예를 들어 로컬 서버 주소와 `/api/v1`을 결합하는 규칙을 한 곳에 정합니다. Mock은 주소 없이 실행되도록 유지하세요. `VITE_` 값은 브라우저 번들에 노출됩니다. Gemini 키, DB 연결 정보, JWT 서명 비밀은 서버 환경 변수로만 관리합니다. 백엔드 기본 CORS에 `http://localhost:5173` 및 `http://localhost:3000`이 포함되므로 다른 개발·배포 Origin은 실제 배포 설정에서 확인해야 합니다.

## 백엔드 담당자에게 확인할 사항

- 수업·분반 개설/조회, 초대 코드, 참여·승인, 수강생 조회, 수업 운영 권한 계약이 필요합니다. 현재 서버는 계정의 전역 관리자 유형을 반환하지 않고, 매칭 권한은 프로젝트 소유자로 검사합니다. 프로젝트 생성은 인증 사용자에게 열려 있고 단건 조회·신청에는 분반 권한 검사가 없으므로 실제 서비스 권한 정책을 합의해야 합니다.
- 분반별·내 팀플·관리 팀플 목록, 매칭 작업 목록, 학생용 매칭 상태, 실행 대상/제외 목록, 작업 시각, 전체 팀 공통시간 응답은 현재 라우터·스키마에 정의되어 있지 않습니다. 목록 페이지와 접근 제한을 먼저 합의하세요.
- 재시도의 새 작업 생성은 확인되지만 동시에 진행 중인 작업을 서버에서 막는 정책과 멱등성은 별도 확인이 필요합니다. Mock은 중복 실행과 확정을 막습니다.
- 회원가입·로그인은 별도 FastAPI 라우트가 없습니다. 사용자 정보 수정, 프로젝트 수정·삭제, 신청 취소, 회의 예약·알림, 독립적인 공유 동의 수정 라우트도 확인되지 않았습니다.

근거 소스는 `backend/app/main.py`, `backend/app/core/{auth,errors,config}.py`, `backend/app/domains/{users,timetables,projects,matching,teams}`, `backend/app/matching/common/{timegrid,meeting_slots}.py`입니다.
