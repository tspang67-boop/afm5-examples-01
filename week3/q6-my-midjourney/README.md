# 퀘스트 ⑤ My 미드저니 「꿈틀」 — 한 줄로 그리는 AI 그림 공방

화면(`index.html`) → 내 서버(`server.js`) → AI 이미지 생성 API. 「My ChatGPT」와 같은 세 칸 구조입니다.

## 실행하는 법
```powershell
cd week3/q6-my-midjourney
npm install
node server.js
```
→ http://localhost:3000

## 기능
- 서비스 이름, 프롬프트 입력창, **✨ Imagine** 버튼, 만든 그림이 격자로 쌓이는 갤러리
- **스타일 버튼 6개**: 그대로 · 🎨 수채화 · 👾 픽셀 아트 · 🧸 3D 애니메이션 · ✒️ 흑백 스케치 · 🎬 영화 장면 → 누르면 프롬프트 뒤에 스타일 문구가 붙습니다
- 그리는 동안 로딩 애니메이션, **버튼 잠금**(서버도 한 번에 한 장만 받음 → 실수로 여러 장 만들어 요금 나가는 것 방지)
- 갤러리 그림을 누르면 크게 보이고 프롬프트도 함께 보임 · 프롬프트 복사 / 같은 프롬프트로 다시
- 만든 그림은 서버의 `images/` 폴더에 파일로 저장되고, 목록은 `images/gallery.json`에 남아 서버를 껐다 켜도 유지됩니다

## 엔드포인트
| 메서드 | 경로 | 요청 | 응답 |
|---|---|---|---|
| POST | /api/imagine | `{ prompt, style }` | `{ success, data: { id, prompt, style, url, provider } }` |
| GET | /api/gallery | - | `{ success, data: [그림 목록, 최신순] }` |
| GET | /api/health | - | `{ success, data: { provider, styles } }` |

## API 키 (서버만 알게)
- `.env`에 `GEMINI_API_KEY=...`를 넣으면 Gemini 이미지 모델(`gemini-3.1-flash-image`)로 그립니다. 키는 `server.js`만 읽습니다.
- 키가 없거나 Gemini 가 실패하면 키 없이 쓰는 무료 Pollinations 로 그립니다. 이번 갤러리 그림은 Pollinations 로 만들었습니다.
- Gemini 이미지 생성은 무료 한도가 없거나 적을 수 있으니 Google AI Studio 요금표를 먼저 확인하세요.
- `.env`와 `node_modules/`는 `.gitignore`에 있습니다.

> Vercel 같은 서버리스에서는 `images/` 폴더에 파일을 저장할 수 없어서, 이 앱은 내 컴퓨터(`node server.js`)에서 돌리는 걸 기준으로 만들었습니다.

## 파일
- `server.js` · `index.html` · `package.json` · `vercel.json`
- `images/` 만든 그림과 `gallery.json`
- `prompts.md` 마음에 드는 그림 3장과 프롬프트
- `screenshot-gallery.jpg` 갤러리에 10장 이상 보이는 화면 · `agent-chat-*.png` 에이전트 대화 스크린샷
