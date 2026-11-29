# 팀플 매칭 프론트엔드

학생의 수업 시간표와 개인 일정을 바탕으로 팀플 참여, 팀 배정, 공통 회의시간 확인을 하는 React 앱입니다. 로그인은 Supabase Auth, 데이터·시간표 인식·매칭은 `backend`의 FastAPI 서버를 씁니다.

## 실행 환경

- Node.js 22.22.0 이상을 요구합니다. 검수 환경은 Node.js 26.13.1과 npm 11.20.0입니다. npm은 Node.js에 포함된 버전을 사용할 수 있습니다.
- 잠금 파일에서 확인한 버전은 React·React DOM 19.3.1, React Router 8.5.2, Vite 8.3.8, Vite React 플러그인 6.3.0, Lucide React 1.79.0, Pretendard 1.3.9입니다.

```sh
cd frontend
npm ci
npm run dev
npm run build
npm run preview
npm test
```

개발 서버의 기본 주소는 `http://localhost:5173`입니다. Windows PowerShell에서 실행 정책이 npm 스크립트를 차단하면 `npm.cmd`를 사용하세요. 정적 배포 시 React Router 경로를 `index.html`로 전달하는 SPA 폴백을 설정하세요.

### 환경 변수 (`.env.example`를 `.env`로 복사)

| 이름 | 값 |
|---|---|
| `VITE_API_URL` | 백엔드 주소. 개발 서버 기본값은 `http://localhost:8000`, 배포 빌드 기본값은 같은 도메인(`/api`). 루트 `vercel.json`으로 백엔드와 함께 배포하면 넣지 않습니다. 다른 도메인의 백엔드를 쓸 때만 넣고, 그 백엔드 `CORS_ORIGINS`에 이 웹 주소를 추가합니다. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | 백엔드 `SUPABASE_URL`과 **같은** Supabase 프로젝트의 주소와 anon(public) 키. 없으면 로그인 화면이 설정 안내 오류를 보여 줍니다. |

관리자(교수자) 계정은 백엔드 `.env`의 `ADMIN_EMAILS`에 로그인 이메일을 넣어 정합니다.

Supabase 없이 로컬에서만 시험할 때: 백엔드를 `SUPABASE_JWT_SECRET=<임의 값>`으로 띄우고 같은 값으로 서명한 토큰(`sub`, `aud: "authenticated"`, `email`)을 개발 서버 브라우저의 `localStorage.devToken`에 넣으면 로그인된 상태로 열립니다. 이 경로는 `npm run dev`에서만 동작합니다.

## 코드 구조

| 경로 | 역할 |
|---|---|
| `src/main.jsx`, `src/app` | 진입점, Provider 구성, 라우팅, Supabase 로그인 |
| `src/api` | 백엔드 호출(`api()`)과 Supabase 클라이언트 |
| `src/layouts`, `src/config` | 공통 레이아웃, 학생·관리자 메뉴, 랜딩 콘텐츠 |
| `src/pages`, `src/pages/admin` | 학생·공통 화면 및 수업 운영 화면 |
| `src/components`, `src/components/admin` | 시간표, 카드, 대화상자, 상태 배지, 팀 가용시간과 운영 UI |
| `src/timetable`, `src/projects` | 시간표·일정 검증 및 변환, 프로젝트 상태 표시 |
| `src/mocks` | 이름만 예전 그대로인 서버 데이터 Provider(시간표·개인 일정·분반·팀플·매칭)와 화면용 가공 함수. 가짜 데이터는 없습니다 |
| `src/styles` | 디자인 토큰, 공통 UI와 화면별 CSS |

## 기능 및 라우팅

| 이용자 | 경로 | 기능 |
|---|---|---|
| 공통 | `/`, `/login`, `/signup` | 서비스 소개, 로그인, 회원가입 |
| 학생 | `/dashboard`, `/mypage` | 시간표·수업·팀 요약, 조회 전용 프로필, 공유 동의 |
| 학생 | `/timetable/upload`, `/timetable/upload/result`, `/timetable/upload/complete` | 이미지 검증, AI 인식(백엔드 Gemini)·수정·저장 |
| 학생 | `/timetable`, `/busy-intervals` | 시간표 및 개인 일정 관리, 가용시간 미리보기 |
| 학생 | `/courses/join`, `/courses`, `/courses/:sectionId` | 초대 코드 참여, 내 수업, 분반별 팀플 |
| 학생 | `/projects`, `/projects/:projectId`, `/my-projects` | 참여 수업의 팀플, 모집형 신청·자동형 조건, 내 팀플 |
| 학생 | `/teams`, `/teams/:teamId`, `/projects/:projectId/teams` | 본인 확정 팀·팀원·공통시간·추천회의시간 복사 |
| 운영자 | `/admin`, `/admin/mypage` | 관리 현황, 조회 전용 프로필, 공유 동의 |
| 운영자 | `/admin/courses`, `/admin/courses/new`, `/admin/courses/:sectionId` | 분반 목록·개설·관리, 초대 코드 확인·복사 |
| 운영자 | `/admin/students`, `/admin/courses/:sectionId/students` | 분반 선택, 수강생·시간표·동의 상태 조회와 필터 |
| 운영자 | `/admin/projects`, `/admin/courses/:sectionId/projects`, `/admin/courses/:sectionId/projects/new`, `/admin/courses/:sectionId/projects/:projectId` | 팀플 목록, 생성, 상세. `/admin/projects?task=create`는 생성할 분반 선택 |
| 운영자 | `/admin/matching`, `/admin/courses/:sectionId/projects/:projectId/matching` | 대상·조건 확인, 실행·대기·진행·실패 |
| 운영자 | `/admin/results`, `/admin/courses/:sectionId/projects/:projectId/results?run=:runId` | 작업 필터, 팀별 결과, 최종 확정 |

이전 주소 `/timetable/edit`는 내 시간표로 이동합니다. `/projects/new`과 `/matching-runs/:runId`는 해당 운영 계정에서 현재 관리 주소로 연결됩니다. 비로그인 사용자가 보호 경로를 열면 로그인 후 계정 권한에 맞는 같은 경로 또는 대시보드로 이동합니다. 학생의 관리자 경로, 다른 운영자의 분반·작업, 다른 학생의 팀은 권한 안내로 처리합니다. 등록된 경로 밖은 404 화면으로 처리합니다.

## 백엔드 연결

| 화면 | API |
|---|---|
| 로그인 후 내 정보 | `GET /users/me` (`is_admin`으로 관리자 화면 결정) |
| 시간표 인식·저장, 공유 동의 | `POST /timetables/parse`, `GET·PUT /timetables/me` |
| 개인 일정 | `GET·PUT /users/me/busy-intervals` (요일별 행을 화면에서 일정 하나로 묶음) |
| 수업 개설·참여 | `POST /sections`, `GET /sections`, `GET /sections/invites/{code}`, `POST /sections/join` |
| 수강생 현황(관리자) | `GET /sections/{id}/students` |
| 팀플 | `GET /sections/{id}/projects`, `POST /projects`, `POST /projects/{id}/join` |
| 매칭 | `POST /projects/{id}/matching-runs`, `GET /projects/{id}/matching-runs`(진행 중이면 1.5초마다 다시 읽음), `POST /matching-runs/{id}/confirm` |
| 내 팀 | `GET /projects/{id}/teams` |

시간표 블록은 과목명이 같은(공백 무시) 참여 분반에 자동으로 연결됩니다.

## 범위와 다음 단계

알림, 프로필 수정, 수업 참여 승인·탈퇴, 신청 취소, 팀플 수정, 실시간 회의 예약·캘린더, 구독·결제는 현재 범위 밖입니다. 권한은 모두 서버에서 검증합니다.

- [백엔드 API 연동 문서](docs/API_INTEGRATION.md)
- [검수 및 테스트 보고서](docs/QA_REPORT.md)
- [Vercel 배포 가이드](docs/DEPLOYMENT.md)
