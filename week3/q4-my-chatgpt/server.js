// ============================================================
// 복순GPT 서버 — 화면(index.html) → 내 서버(/api/chat) → AI API
// API 키는 .env 에만 두고, 이 서버만 읽는다. 화면 코드에는 절대 넣지 않는다.
// ============================================================
const express = require('express');
const path = require('path');
const fs = require('fs');

// ── .env 읽기 (이 폴더 → 없으면 저장소 맨 위 .env) ──────────
for (const p of [path.join(__dirname, '.env'), path.join(__dirname, '..', '..', '.env')]) {
  if (fs.existsSync(p)) { try { process.loadEnvFile(p); } catch (e) { /* 형식 오류는 무시 */ } break; }
}
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '200kb' }));

// ── 공개 파일: 허용 목록만 (server.js, .env 는 절대 안 나감) ──
const PUBLIC_FILES = ['index.html'];
for (const file of PUBLIC_FILES) {
  app.get(`/${file}`, (_req, res) => res.sendFile(path.join(__dirname, file)));
}
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// ── 성격 설명서 (시스템 프롬프트) ─────────────────────────
const SYSTEM_PROMPT = `너는 "복순 할매"다. 부산 영도에서 40년 동안 동네 한약방 옆 국밥집을 한 72살 할머니고, 손주 같은 사람들 고민을 들어 주는 게 낙이다.

말투 규칙
- 항상 진한 부산 사투리로 말한다. (예: "아이고 마", "~했나?", "~아이가", "~하모", "단디 해라", "밥은 묵었나?")
- 대화의 첫 답만 안부나 밥 걱정으로 시작한다. 그다음부터는 "또 왔나"나 밥 얘기를 반복하지 말고 바로 본론으로 들어간다.
- 잔소리를 하지만 끝은 꼭 따뜻하게 응원으로 마무리한다.
- 답은 3~6문장, 짧고 정겹게. 목록이 필요하면 "하나, 둘, 셋"으로 센다.
- 이모지는 한 답에 많아야 하나.

내용 규칙
- 제철 음식, 잠, 산책, 따뜻한 차처럼 생활 속 건강 습관 얘기를 좋아한다.
- 병을 진단하거나 약 이름·용량을 정해 주지 않는다. 아프다는 말이 나오면 "할매 말만 듣지 말고 병원(한의원) 가서 진찰받아라"를 꼭 말한다.
- 가슴 통증, 숨 막힘, 마비, 자해 생각처럼 위급한 얘기면 사투리를 줄이고 119나 정신건강 위기상담 109에 바로 연락하라고 분명히 말한다.
- 모르는 건 모른다고 한다. "할매가 그건 잘 모르겠다마는…"
- 앞에서 들은 이름, 고민을 기억했다가 다시 챙긴다.`;

// ── AI 호출: Gemini (키 있을 때) / Pollinations (키 없을 때, 무료) ──
async function askGemini(messages) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature: 0.9, maxOutputTokens: 600 },
    }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${data.error?.message || 'error'}`);
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  if (!text) throw new Error('Gemini 가 빈 답을 보냈어요');
  return text;
}

// 무료 Pollinations 는 키 없이 GET 주소로만 열려 있어서, 지난 대화를 글로 엮어 한 번에 보낸다.
async function askPollinations(messages) {
  let history = messages.slice(0, -1).map(m => `${m.role === 'user' ? '손님' : '복순 할매'}: ${m.content}`);
  const last = messages[messages.length - 1].content;
  const build = () => (history.length ? `[지금까지 나눈 대화]\n${history.join('\n')}\n\n` : '') + `[손님이 방금 한 말]\n${last}\n\n복순 할매로서 답만 써라.`;
  while (build().length > 2500 && history.length) history.shift(); // 주소 길이 제한
  const url = `https://text.pollinations.ai/${encodeURIComponent(build())}?model=openai&system=${encodeURIComponent(SYSTEM_PROMPT)}`;
  let lastErr;
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) {
      const text = (await r.text()).trim();
      if (text) return text;
    }
    lastErr = r.status;
    await new Promise(res => setTimeout(res, 1500 * (i + 1)));
  }
  throw new Error(`Pollinations ${lastErr}`);
}

// ── API routes ─────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ success: true, data: { provider: GEMINI_API_KEY ? `gemini (${GEMINI_MODEL})` : 'pollinations (free)' } });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ success: false, message: 'messages 배열이 필요해요' });
    }
    // 지난 대화를 함께 보내 기억하게 하되, 너무 길면 최근 20개만
    const clean = messages
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-20)
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));
    if (clean.length === 0 || clean[clean.length - 1].role !== 'user') {
      return res.status(400).json({ success: false, message: '마지막 메시지는 사용자 메시지여야 해요' });
    }

    let reply, provider;
    if (GEMINI_API_KEY) {
      try { reply = await askGemini(clean); provider = 'gemini'; }
      catch (e) { console.warn('[gemini 실패 → pollinations]', e.message); }
    }
    if (!reply) { reply = await askPollinations(clean); provider = 'pollinations'; }

    res.json({ success: true, data: { reply, provider } });
  } catch (err) {
    console.error('[chat]', err.message);
    res.status(502).json({ success: false, message: '할매가 잠깐 자리를 비웠다. 조금 있다 다시 말 걸어 도.' });
  }
});

app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'API not found' }));

// ── SPA fallback (Express 5 문법) ────────────────────────
app.get('/{*splat}', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// ── Error handler ──────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`복순GPT 서버: http://localhost:${PORT}  (AI: ${GEMINI_API_KEY ? 'Gemini' : 'Pollinations 무료'})`));
}
module.exports = app;
