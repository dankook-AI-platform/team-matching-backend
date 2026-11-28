# 팀플 매칭 프론트엔드

학생의 수업 시간표와 개인 일정을 바탕으로 팀플 참여, 팀 배정, 공통 회의시간 확인을 시연하는 React MVP입니다. 학생과 수업 운영자가 같은 탭에서 공통 Mock 데이터를 사용합니다.

## 실행 환경

- Node.js 22.22.0 이상을 요구합니다. 검수 환경은 Node.js 26.13.1과 npm 11.20.0입니다. npm은 Node.js에 포함된 버전을 사용할 수 있습니다.
- 잠금 파일에서 확인한 버전은 React·React DOM 19.3.1, React Router 8.5.2, Vite 8.3.8, Vite React 플러그인 6.3.0, Lucide React 1.79.0, Pretendard 1.3.9입니다.

```sh
cd frontend
npm ci
npm run dev
npm run build
npm run preview
node --test tests/mvp-qa.test.js
```

개발 서버의 기본 주소는 `http://localhost:5173`입니다. Windows PowerShell에서 실행 정책이 npm 스크립트를 차단하면 `npm.cmd`를 사용하세요. 개발 서버와 빌드에는 환경 변수, 백엔드, DB, AI 키가 필요하지 않습니다. 정적 배포 시 React Router 경로를 `index.html`로 전달하는 SPA 폴백을 설정하세요. 이 프로젝트에는 lint/test npm 스크립트가 정의되어 있지 않습니다.

## 코드 구조

| 경로 | 역할 |
|---|---|
| `src/main.jsx`, `src/app` | 진입점, Provider 구성, 라우팅, Mock 인증 |
| `src/layouts`, `src/config` | 공통 레이아웃, 학생·관리자 메뉴, 랜딩 콘텐츠 |
| `src/pages`, `src/pages/admin` | 학생·공통 화면 및 수업 운영 화면 |
| `src/components`, `src/components/admin` | 시간표, 카드, 대화상자, 상태 배지, 팀 가용시간과 운영 UI |
| `src/timetable`, `src/projects` | 시간표·일정 검증 및 변환, 프로젝트 상태 표시 |
| `src/mocks` | 초기 데이터, 사용자별 Provider, 시연용 인식·수업·팀플·매칭 서비스 |
| `src/styles` | 디자인 토큰, 공통 UI와 화면별 CSS |

## 기능 및 라우팅

| 이용자 | 경로 | 기능 |
|---|---|---|
| 공통 | `/`, `/login`, `/signup` | 서비스 소개, 로그인, 회원가입 |
| 학생 | `/dashboard`, `/mypage` | 시간표·수업·팀 요약, 조회 전용 프로필, 공유 동의 |
| 학생 | `/timetable/upload`, `/timetable/upload/result`, `/timetable/upload/complete` | 이미지 검증, Mock 인식·수정·저장 |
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

## Mock 데이터와 시연

아래는 기존 코드에 정의된 가상 계정입니다.

| 용도 | 이메일 | 비밀번호 |
|---|---|---|
| 학생 | `demo@example.com` | `Teamplay123!` |
| 운영자 | `admin@example.com` | `TeamplayAdmin123!` |
| 다른 분반 운영자 | `admin2@example.com` | `TeamplayAdmin123!` |

React Context는 현재 계정과 사용자별 시간표·일정·분반 참여를 메모리에 둡니다. 분반 ID와 시간표 블록 ID의 연결, 프로젝트 ID와 신청·매칭 작업·확정 팀의 관계는 분리됩니다. 공유 동의는 계정 단위이고, 로그인 전환 후에도 같은 탭의 작업 상태와 저장 데이터는 유지됩니다. 전체 새로고침은 Mock 계정과 편집 상태를 초기화합니다. 보호 경로는 다시 로그인한 뒤 열 수 있지만 새로고침 전에 만든 Mock 항목은 다시 생성해야 합니다. 시연에서는 실제 비밀번호나 개인정보를 입력하지 마세요.

- **모집형** — 운영자로 로그인하고 자료구조 01분반의 `자료구조 스터디 팀플`에서 실행합니다. 기존 테스트 학생의 신청이 포함되어 있습니다. 같은 탭에서 학생으로 로그인해 확정 전 안내를 확인한 뒤, 운영자로 돌아가 확정하고 학생의 **내 팀**을 열 수 있습니다. 새 신청 흐름은 마감일 없는 `데이터 시각화 사례 발표`로 확인할 수 있습니다.
- **자동형** — 학생이 데이터 시각화 01분반에 참여한 상태에서 해당 과목의 시간표 등록과 공유 동의를 확인합니다. 운영자가 `공공데이터 대시보드 팀플`을 실행하면 대상·제외 명단이 기록됩니다. 실행 이후 동의를 바꿔도 이미 만들어진 작업의 명단과 확정 팀은 그대로 조회됩니다.
- **인식 및 매칭** — 업로드에서 확인·수정할 고정 인식 초안을 반환합니다. 개발 서버에서는 인식 실패 후 재시도를 시연할 수 있습니다. 매칭은 대상 인원을 균형 있게 나누고 고정 공통시간을 보여 줍니다. 실행 실패와 결과 생성 실패를 선택해 새 작업 재시도도 시연할 수 있습니다. 실제 AI 인식과 OR-Tools 최적화는 백엔드 담당입니다.

## 범위와 다음 단계

시연용 수업·분반, 초대 코드, 수강생과 학생·관리자 목록은 실제 백엔드 계약이 필요합니다. 프로필 수정, 수업 참여 승인·탈퇴, 신청 취소, 팀플 수정, 실시간 회의 예약·캘린더·알림, 구독·결제는 현재 MVP 범위 밖입니다. 브라우저의 Mock 권한 제한과 샘플 계정은 시연용이고, 실제 권한은 서버에서 검증합니다.

- [백엔드 API 연동 문서](docs/API_INTEGRATION.md)
- [검수 및 테스트 보고서](docs/QA_REPORT.md)
- [Vercel 배포 가이드](docs/DEPLOYMENT.md)
