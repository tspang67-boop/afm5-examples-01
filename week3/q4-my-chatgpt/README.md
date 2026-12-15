# 퀘스트 ④ My ChatGPT 「복순GPT」 — 부산 영도 복순 할매 상담소

화면(`index.html`) → 내 서버(`server.js`, `POST /api/chat`) → AI API(Gemini) 세 칸으로 만든 나만의 ChatGPT입니다.

## 캐릭터 (시스템 프롬프트)
72살 부산 영도 「복순 할매」. 진한 부산 사투리, 첫마디는 늘 밥 걱정, 잔소리 끝엔 꼭 응원.
생활 건강 습관 얘기는 좋아하지만 **병을 진단하거나 약을 정해 주지 않고** 아프면 병원(한의원)에 가라고 합니다. 위급한 얘기에는 119 · 109를 안내합니다.
앞에서 한 말을 기억하도록 **지난 대화(최근 20개)를 함께** 보냅니다.

## 실행하는 법
```powershell
cd week3/q4-my-chatgpt
npm install
node server.js
```
→ http://localhost:3000

## API 키 (서버만 알게)
- 저장소 맨 위 `.env`(또는 이 폴더의 `.env`)에 `GEMINI_API_KEY=...` 한 줄을 넣습니다. 키는 [Google AI Studio](https://aistudio.google.com/apikey)에서 만듭니다.
- 키는 `server.js`만 `process.env`로 읽고, `index.html`에는 키가 없습니다.
- `.env`와 `node_modules/`는 `.gitignore`에 들어 있어 GitHub에 올라가지 않습니다.
- `/.env`, `/server.js`로 접속해도 파일 내용 대신 화면이 나오도록 공개 파일을 허용 목록으로만 내보냅니다.
- 키가 없으면 키가 필요 없는 무료 Pollinations 로 대신 답하도록 해 두었습니다. (2026-12 현재 Pollinations 무료 텍스트는 자주 402로 막힘 → Gemini 키를 권장)

## 화면 기능
- 서비스 이름, 말풍선이 쌓이는 대화창, 입력창 + 보내기 버튼
- **답을 기다리는 동안 보내기 버튼 잠금** (같은 질문 여러 번 보내 요금 나가는 것 방지)
- 답이 한 글자씩 타이핑되듯 나옴 · 첫 화면 추천 질문 3개 · 새로고침해도 대화 유지 · 「새 대화」 버튼

## 엔드포인트
| 메서드 | 경로 | 요청 | 응답 |
|---|---|---|---|
| GET | /api/health | - | `{ success, data: { provider } }` |
| POST | /api/chat | `{ messages: [{ role: 'user' \| 'assistant', content }] }` | `{ success, data: { reply, provider } }` |

## 시험해 보고 고친 것
복순GPT와 10번 대화했습니다 (잠, 폰, 차, 점심, 월요병, 야식 라면, 비트코인, 할매의 꿈, 엄마 생신 선물, 이름 기억).
1. **모델 교체:** `gemini-2.5-flash`가 새 사용자에게 막혀(404) → 이 키로 쓸 수 있는 `gemini-3.5-flash-lite`로 바꿈 (답 2초 안팎)
2. **보내기 잠금 버그:** 답이 끝나기 직전의 아주 짧은 틈에 다음 질문이 들어가 대화 순서가 꼬임 → 화면 상태가 아니라 즉시 걸리는 잠금(ref)으로 수정
3. **말버릇 반복:** 매 답마다 「또 왔나! 밥은 묵었나?」로 시작 → 첫 답에만 안부를 하고 그다음부터는 바로 본론으로 가도록 성격 설명서 수정

제일 좋았던 대화 3개:
- `chat-1-sleep.jpg` 잠이 안 와요 → 폰 멀리, 따뜻한 차, 계속되면 병원
- `chat-2-ramen-bitcoin.jpg` 밤 11시 라면 / 「비트코인은 할매가 평생 국밥만 말아봐서 잘 모르겠다마는…」
- `chat-3-remembers-name.jpg` 「제 이름 기억나요?」 → 이름과 앞에서 한 고민 4가지를 다 기억

## 파일
- `server.js` · `index.html` · `package.json` · `vercel.json`
- `chat-*.jpg` 복순GPT와 나눈 대화 스크린샷 · `agent-chat-*.png` 에이전트 대화 스크린샷
