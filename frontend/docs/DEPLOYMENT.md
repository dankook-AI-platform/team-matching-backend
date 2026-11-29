# 프론트엔드 Vercel 배포

React와 Vite로 구성된 프론트엔드 MVP를 GitHub 브랜치에서 Vercel로 배포하는 절차입니다. 현재 빌드는 브라우저에서 Mock 데이터로 실행됩니다.

## 1. GitHub 업로드 준비

- 대상 브랜치에 `frontend/`와 그 안의 `src/`, `index.html`, `vite.config.js`, `package.json`, `package-lock.json`, `vercel.json`, `README.md`, `docs/`, `tests/`, `.gitignore`가 포함되는지 확인합니다.
- `node_modules/`, `dist/`, 실제 `.env` 및 환경별 변수 파일, `.vercel/`, 로컬 로그와 테스트 산출물은 제외합니다. 테스트용 브라우저 프로필과 임시 파일은 `frontend/.mvp-qa/` 또는 `frontend/.tmp/` 아래에 둡니다. 실제 키나 접속 정보는 스테이징하지 않습니다.
- `git add --dry-run -- frontend/`로 포함 대상을 확인합니다. 커밋 전에 `git diff --cached --name-status`로 프론트엔드만 준비됐는지 확인합니다.

## 2. Vercel 프로젝트와 GitHub 연결

1. Vercel에서 **Add New → Project**를 선택합니다. GitHub 계정을 연결하고 대상 저장소를 가져옵니다. 조직 저장소가 목록에 없다면 GitHub 연동에 대상 저장소 접근 권한이 있는지 확인합니다. [Vercel Git 연동 가이드](https://vercel.com/docs/git)
2. 가져오기 화면에서 아래 빌드 설정을 확인합니다. Root Directory는 프로젝트 설정에서 지정합니다. [Vercel 빌드 설정](https://vercel.com/docs/builds/configure-a-build)

   | 설정 | 값 |
   |---|---|
   | Root Directory | `frontend` |
   | Framework Preset | `Vite` |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |
   | Install Command | 기본값 사용. npm 잠금 파일은 `package-lock.json` |
   | Node.js | Vercel 지원 버전 중 `>=22.22.0`을 충족하는 버전. 예를 들어 `24.x` |

   `vercel.json`이 프리셋, 빌드 명령과 출력 경로를 설정합니다. 빌드 로그에서 적용된 Node.js 버전을 확인합니다. [Vercel 설정 파일](https://vercel.com/docs/project-configuration/vercel-json) · [Vercel Node.js 버전](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

3. 배포할 브랜치에 `frontend/`가 올라와 있는지 확인합니다. `main`에 프론트엔드가 들어갈 때까지 `feature/frontend`에서 Preview로 검수할 수 있습니다. 해당 브랜치를 공개 Production 도메인에 연결하려면 **Settings → Environments → Production → Branch Tracking**에서 `feature/frontend`를 지정합니다. 기본 Production 브랜치에 `frontend/`가 없으면 그 브랜치의 빌드는 실패할 수 있습니다. [Vercel Production 및 Preview 브랜치](https://vercel.com/docs/git#production-branch)
4. 선택한 브랜치의 배포를 시작합니다. GitHub가 연결된 뒤에는 해당 브랜치에 푸시할 때 새 배포가 생성됩니다. Production 브랜치의 변경은 Production에 반영되고 다른 브랜치의 변경은 기본적으로 Preview를 생성합니다. 외부 공유 전에는 시크릿 창에서 배포 주소를 열어 접근 권한을 확인합니다. Preview 접속에는 프로젝트의 Deployment Protection 설정에 따라 Vercel 로그인이 필요할 수 있습니다. [Vercel 배포 보호](https://vercel.com/docs/deployment-protection)

## 3. 직접 URL 접근과 새로고침

`src/main.jsx`의 `BrowserRouter`는 배포 도메인의 루트를 기준으로 경로를 처리합니다. `vercel.json`의 SPA rewrite가 `/projects/2/teams`나 `/admin/results`처럼 앱 내부 주소로 직접 들어온 요청을 `/index.html`에 전달합니다. React Router가 주소를 해석한 뒤 로그인과 접근 권한을 검사하고 등록되지 않은 주소에는 앱의 404 화면을 표시합니다. Vite는 JavaScript, CSS와 Pretendard 폰트를 빌드해 `/assets/`에 배치합니다. [Vercel Vite SPA 설정](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas)

기본 제공 Mock 계정으로 접근 가능한 상세 페이지를 새로고침하면 로그인 화면으로 이동할 수 있습니다. 같은 권한의 계정으로 다시 로그인한 뒤 그 주소가 열리는지 확인합니다. 새로고침 전에 화면에서 만든 Mock 데이터는 초기화되므로 해당 데이터의 상세 URL은 사라질 수 있습니다.

## 4. 환경 변수와 실제 API 연동

- 현재 배포는 **Environment Variables를 비워 둔 상태**에서 실행합니다. 실제 백엔드 주소와 인증 키는 필요하지 않습니다.
- API 연동 시 공통 HTTP 클라이언트가 `VITE_API_BASE_URL` 같은 공개 설정값을 읽도록 구현하고, Vercel의 **Settings → Environment Variables**에서 Preview와 Production에 해당하는 값을 지정합니다. 변수 변경은 새 배포에 반영합니다. `VITE_` 값은 브라우저에 공개되므로 Gemini 키, DB 접속 정보, JWT 서명 비밀은 백엔드 환경 변수로 관리합니다. [Vercel 환경 변수](https://vercel.com/docs/environment-variables) · [Vite 환경 변수](https://vite.dev/guide/env-and-mode)
- 연동할 때 Mock 조회·저장을 실제 서비스 호출로 교체하고, 배포 Origin을 백엔드 CORS에 등록합니다. 인증 만료와 권한 오류, 이미지 업로드, 비동기 매칭 상태 조회를 연결합니다. 같은 도메인에서 API를 제공할 경우 `/api` 응답이 SPA 폴백에 들어가지 않도록 라우팅을 별도로 검증합니다. [백엔드 API 연동 문서](API_INTEGRATION.md)

## 5. 배포 전후 확인

`frontend/`에서 아래 명령으로 로컬 빌드와 테스트를 실행합니다. Vite Preview는 빌드 결과물을 확인하는 로컬 서버입니다. Vercel rewrite와 배포 접근 권한은 실제 배포 주소에서 확인합니다.

```sh
npm ci
npm run build
node --test tests/mvp-qa.test.js
npm run preview
```

- 새 브라우저 세션에서 랜딩 화면, 폰트, 아이콘을 확인합니다. 개발자 도구에서 `/assets/`의 JavaScript, CSS, 폰트 요청 오류가 없는지 확인합니다.
- [README의 시연 계정](../README.md#mock-데이터와-시연)으로 학생 대시보드와 관리자 대시보드에 접속합니다. 학생이 관리자 주소를 열었을 때 제한되는지 확인합니다.
- 학생 팀 상세 URL과 관리자 매칭 결과 URL을 주소창에서 직접 열고 새로고침합니다. 로그인 후 기본 제공 데이터가 열리는지 확인합니다. 존재하지 않는 경로에는 앱의 404 화면이 표시되는지 확인합니다.
- 가상의 이미지와 일정으로 시간표 업로드, 수업 참여, 팀플 신청, Mock 매칭 확정과 추천 회의시간 표시를 확인합니다. 브라우저 네트워크 탭에서 실제 백엔드나 AI 요청이 없는지 확인합니다.
- 공유할 URL은 시크릿 창에서도 접속을 확인합니다. 배포 화면에서 연결된 브랜치, 커밋과 빌드 로그를 확인합니다.

## Mock 데이터 범위

시연 계정과 초기 데이터는 배포 번들에 포함됩니다. 가입 및 시연 중 변경한 데이터는 현재 탭의 메모리에 유지되며 새로고침하면 초기 데이터로 돌아갑니다. 학생과 운영자 전환을 함께 확인하려면 같은 탭에서 로그아웃 후 다른 계정으로 로그인합니다. 탭, 기기, 접속자 사이에는 변경 데이터가 동기화되지 않습니다. AI 인식과 매칭 결과는 시연용입니다. 실제 수업 자료나 개인정보를 입력하지 마세요. 사용자 간 접근 권한과 데이터 저장은 실제 백엔드 연동 단계에서 검증해야 합니다.
