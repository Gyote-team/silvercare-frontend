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

백엔드 PR #61을 먼저 적용하고 프론트엔드 PR #29를 배포합니다. 프론트는 항상 `cursorMode=true`로 조회하고 `hasMore`·`nextCursor`를 사용합니다. 구버전 서버는 이 계약을 지원하지 않으므로 프론트만 먼저 배포하지 않습니다. 롤백은 프론트부터 진행합니다.

첫 조회에는 커서를 보내지 않고, 다음 결과는 서버 커서로 조회합니다. 이전 결과는 해당 대상·기간에서 저장한 커서 이력으로 재조회합니다. `page` 오프셋과 전체 건수 계산은 사용하지 않으며 화면에도 정확하지 않은 전체 건수를 표시하지 않습니다. 대상·기간 변경 시 이력을 초기화하고, 조회 실패의 재시도는 같은 커서를 유지합니다. 기간 적용·초기화는 브라우저 이력에 남겨 뒤로 가기로 이전 검색 조건을 복원합니다.

백엔드는 한 요청에 검사할 후보 수를 제한합니다. 따라서 빈 items와 hasMore=true가 함께 오면 최종 빈 목록 대신 ‘계속 찾기’를 안내합니다. 다음 커서는 마지막 검사 위치에서 이어지므로 상한 뒤의 일정을 누락하지 않습니다. hasMore=false에서만 다음 결과 이동을 막습니다.

공통 UI #27과 채팅 개선 #26이 반영된 develop을 병합했습니다. 빈 목록 안내·연결 대상 비활성화·필요할 때만 보이는 이동 버튼과 기간별 문구를 유지합니다. #28이 먼저 병합되면 최신 develop을 다시 반영해 공통 CSS·테스트·API 타입 변경을 보존합니다.
