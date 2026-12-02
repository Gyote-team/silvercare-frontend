# 🩺 SilverCare AI · Frontend

SilverCare의 고령 사용자·보호자용 Next.js 웹 화면입니다. Spring Boot 백엔드 API와 통신하며, OCR·STT·LLM 같은 Python AI 서버 코드는 이 레포에 포함하지 않습니다.

## 🧭 구성

- Next.js 15 / React 19 / TypeScript
- 카카오 로그인과 역할 선택 화면
- 개인·보호자 홈, 연결 관리, 건강기록·문서·타임라인 화면
- 백엔드 API: `http://localhost:8080` (기본값)

## 🚀 실행

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. 백엔드는 별도 터미널에서 먼저 실행해야 합니다.

## 🔗 환경 변수

- `NEXT_PUBLIC_API_BASE`: Spring Boot API 주소입니다. 기본값은 `http://localhost:8080`입니다.
- `NEXT_PUBLIC_`으로 시작하는 값은 브라우저에 노출됩니다. API 키·비밀번호 같은 비밀값은 절대 넣지 않습니다.

## 🧪 확인

```powershell
npm run build
```

## 📦 함께 사용하는 레포

- Backend: https://github.com/Gyote-team/silvercare-backend
- AI 서버: 별도 Python 레포 예정

## 음성 기록

`/records`에서 건강 음성을, `/visits/{visitId}`에서 진료실 녹음을 올리고 변환 초안을 확인·수정·확정할 수 있습니다. 확정 전에는 건강기록에 저장하지 않습니다. 마이크를 사용할 수 없는 브라우저는 음성 파일을 선택할 수 있습니다.

실제 변환에는 백엔드의 음성 마이그레이션과 `VOICE_ENABLED=true`, 같은 DB·저장소를 사용하는 AI 음성 작업자 및 STT 키 설정이 필요합니다. 기본 비활성 환경은 업로드 시 사용 불가 안내를 표시합니다. 브라우저 마이크는 HTTPS 또는 localhost 환경에서 사용합니다.


## 일정 기간 검색 배포·조회 계약

백엔드 PR #61을 먼저 적용하고 프론트엔드 PR #29를 배포합니다. 구버전 서버는 from/to를 무시해 전체 일정을 반환할 수 있으므로 프론트만 먼저 배포하지 않습니다. 롤백은 프론트를 먼저 되돌립니다.

화면은 이전·다음 페이지와 정확한 전체 건수를 제공하는 page/size 계약을 사용합니다. nextCursor는 기간 조회 API의 선택적 이어보기 계약이며 현재 화면에서는 소비하지 않습니다. 기간 없는 page/size 응답은 nextCursor=null입니다. 기간 적용·초기화는 브라우저 이력에 남겨 뒤로 가기로 이전 검색 조건을 복원합니다.

공통 UI PR #27이 반영된 develop을 병합해 빈 목록 안내·필요할 때만 보이는 페이지 버튼·선택 기간 빈 결과 문구를 함께 유지합니다. 알림 설정 PR #28이 먼저 병합되면 최신 develop을 다시 반영해 공통 CSS·테스트·API 타입 변경을 보존합니다.
