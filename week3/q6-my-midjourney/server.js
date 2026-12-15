// ============================================================
// 꿈틀 (My 미드저니) 서버 — 화면 → 내 서버(/api/imagine) → AI 이미지 API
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
const GEMINI_IMAGE_MODEL = (process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image').trim();

const app = express();
const PORT = process.env.PORT || 3000;
const IMAGES_DIR = path.join(__dirname, 'images');
const GALLERY_FILE = path.join(IMAGES_DIR, 'gallery.json');

app.use(express.json({ limit: '50kb' }));

// ── 공개 파일: index.html 과 images 폴더만 ──────────────────
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.use('/images', express.static(IMAGES_DIR, { index: false, dotfiles: 'deny' }));

// ── 갤러리 저장소: 메모리 + images/gallery.json (재시작해도 유지) ──
fs.mkdirSync(IMAGES_DIR, { recursive: true });
let gallery = [];
try { gallery = JSON.parse(fs.readFileSync(GALLERY_FILE, 'utf8')); } catch (e) { gallery = []; }
const saveGallery = () => fs.writeFileSync(GALLERY_FILE, JSON.stringify(gallery, null, 2));

// ── 스타일 버튼 → 프롬프트 뒤에 붙는 문구 ────────────────────
const STYLES = {
  none: '',
  watercolor: ', soft watercolor painting, wet paper texture, gentle pastel washes',
  pixel: ', 16-bit pixel art, crisp pixels, retro video game style, limited palette',
  '3d': ', 3D animation movie still, Pixar-like render, soft global illumination, cute',
  sketch: ', black and white pencil sketch, detailed cross-hatching, on paper',
  cinematic: ', cinematic film still, dramatic lighting, 35mm, shallow depth of field',
};

// ── AI 호출 ────────────────────────────────────────────
async function imagineGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Generate a square image: ${prompt}` }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${data.error?.message || 'error'}`);
  const part = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (!part) throw new Error('Gemini 가 그림을 보내지 않았어요');
  const ext = (part.inlineData.mimeType || 'image/png').includes('jpeg') ? 'jpg' : 'png';
  return { buffer: Buffer.from(part.inlineData.data, 'base64'), ext };
}

async function imaginePollinations(prompt) {
  const seed = Math.floor(Math.random() * 1e6);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&seed=${seed}&nologo=true`;
  let last;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) return { buffer: Buffer.from(await r.arrayBuffer()), ext: 'jpg' };
    last = r.status;
    await new Promise(res => setTimeout(res, 4000 * (i + 1))); // 무료는 한 번에 한 장씩만
  }
  throw new Error(`Pollinations ${last}`);
}

// ── API routes ─────────────────────────────────────────
app.get('/api/gallery', (_req, res) => {
  res.json({ success: true, data: [...gallery].reverse() }); // 최신이 먼저
});

app.get('/api/health', (_req, res) => {
  res.json({ success: true, data: { provider: GEMINI_API_KEY ? `gemini (${GEMINI_IMAGE_MODEL})` : 'pollinations (free)', styles: Object.keys(STYLES) } });
});

let busy = false; // 한 번에 한 장씩 (실수로 여러 장 만들어 요금 나가는 것 방지)
app.post('/api/imagine', async (req, res) => {
  const { prompt, style = 'none' } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ success: false, message: '프롬프트를 적어 주세요' });
  }
  if (prompt.length > 500) return res.status(400).json({ success: false, message: '프롬프트는 500자까지예요' });
  if (!(style in STYLES)) return res.status(400).json({ success: false, message: '모르는 스타일이에요' });
  if (busy) return res.status(429).json({ success: false, message: '지금 다른 그림을 그리는 중이에요. 잠시 후 다시 눌러 주세요' });

  busy = true;
  const fullPrompt = prompt.trim() + STYLES[style];
  try {
    let img, provider;
    if (GEMINI_API_KEY) {
      try { img = await imagineGemini(fullPrompt); provider = 'gemini'; }
      catch (e) { console.warn('[gemini 실패 → pollinations]', e.message); }
    }
    if (!img) { img = await imaginePollinations(fullPrompt); provider = 'pollinations'; }

    const id = Date.now().toString(36);
    const file = `${id}.${img.ext}`;
    fs.writeFileSync(path.join(IMAGES_DIR, file), img.buffer);
    const item = { id, prompt: prompt.trim(), style, fullPrompt, url: `/images/${file}`, provider, createdAt: new Date().toISOString() };
    gallery.push(item);
    saveGallery();
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    console.error('[imagine]', err.message);
    res.status(502).json({ success: false, message: '그림을 받아 오지 못했어요. 잠시 후 다시 해 주세요' });
  } finally {
    busy = false;
  }
});

app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'API not found' }));

// ── SPA fallback (Express 5 문법) ────────────────────────
app.get('/{*splat}', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`꿈틀 서버: http://localhost:${PORT}  (AI: ${GEMINI_API_KEY ? 'Gemini' : 'Pollinations 무료'})`));
}
module.exports = app;
