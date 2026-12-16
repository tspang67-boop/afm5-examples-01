// 네이버 블로그 글쓰기 도우미 (Playwright)
// 실행: $env:NODE_PATH = "$env:APPDATA\npm\node_modules"; node blog.js <명령> [인자]
//
// 명령
//   launch              로그인이 저장되는 창을 9222 포트로 띄움 (계속 실행됨 → 백그라운드로 실행)
//   status              로그인 여부, 현재 주소, 제목·본문 길이
//   write               내 블로그 → 새 글쓰기 화면, 도움말 창 닫기
//   title "<제목>"      제목 칸을 이 제목으로 바꿈
//   body <txt파일>      본문만 비우고 txt 내용을 한 줄씩 입력 (이모지는 안전한 기호로 바꿈)
//   photo <이미지> [n]  본문 n번째 줄(0부터, 기본 1) 끝에 사진 넣기
//   shot <png>          지금 화면 캡처
// 발행·저장 버튼은 절대 누르지 않는다.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CDP = 'http://127.0.0.1:9222';
const PROFILE = path.join(os.homedir(), '.playwright-naver-profile');

// 네이버 에디터에서 4바이트 이모지·FE0F가 들어간 줄은 글자가 사라지거나 줄이 엉킨다.
const EMOJI_MAP = {
  '🔔': '♪', '🎵': '♪', '🎶': '♬', '👶': '♡', '🍼': '♡', '💭': '✎', '📝': '✎',
  '🌙': '☾', '⭐': '☆', '🌟': '☆', '✨': '✧', '💡': '◎', '📌': '▶', '👉': '▶',
  '🙏': '', '😊': '', '😅': '', '😄': '', '🥰': '', '❤️': '♥', '💛': '♥',
  '⚠️': '※', '⚠': '※', '✔️': '✓', '☺️': '',
};
function sanitize(line) {
  let s = line;
  for (const [k, v] of Object.entries(EMOJI_MAP)) s = s.split(k).join(v);
  s = s.replace(/️/g, '').replace(/[\u{10000}-\u{10FFFF}]/gu, '');
  return s.replace(/\s+$/, '').replace(/^ +/, '');
}

async function connect() {
  let browser;
  try { browser = await chromium.connectOverCDP(CDP); }
  catch { console.log('NO_BROWSER: 먼저 "node blog.js launch"를 백그라운드로 실행하세요.'); process.exit(2); }
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes('blog.naver.com')) || ctx.pages()[0];
  return { ctx, page };
}
const editor = page => page.frame({ name: 'mainFrame' });
const titleLoc = f => f.locator('.se-documentTitle .se-text-paragraph').first();
const bodyParas = f => f.locator('.se-component.se-text .se-text-paragraph');
const done = () => process.exit(0); // CDP 연결만 끊고 창은 그대로 둠

async function loggedIn(ctx) {
  return (await ctx.cookies('https://naver.com')).some(c => c.name === 'NID_AUT');
}

const cmds = {
  async launch() {
    try { await chromium.connectOverCDP(CDP); console.log('ALREADY_RUNNING'); return done(); } catch {}
    const ctx = await chromium.launchPersistentContext(PROFILE, {
      headless: false, viewport: null, args: ['--remote-debugging-port=9222'],
    });
    const page = ctx.pages()[0] || (await ctx.newPage());
    if (await loggedIn(ctx)) { await page.goto('https://www.naver.com'); console.log('READY LOGGED_IN'); }
    else { await page.goto('https://nid.naver.com/nidlogin.login?url=https%3A%2F%2Fwww.naver.com'); console.log('READY NEED_LOGIN'); }
    ctx.on('close', () => process.exit(0));
  },

  async status() {
    const { ctx, page } = await connect();
    console.log('LOGGED_IN:', await loggedIn(ctx));
    console.log('URL:', page.url());
    const f = editor(page);
    if (f && (await titleLoc(f).count())) {
      console.log('TITLE:', (await titleLoc(f).innerText()).trim());
      console.log('BODY_CHARS:', (await f.locator('.se-component.se-text').allInnerTexts()).join('').trim().length);
      console.log('IMAGES:', await f.locator('.se-component.se-image').count());
    }
    done();
  },

  async write() {
    const { ctx, page } = await connect();
    if (!(await loggedIn(ctx))) { console.log('NOT_LOGGED_IN'); return done(); }
    await page.goto('https://blog.naver.com/MyBlog.naver');
    await page.waitForLoadState('domcontentloaded');
    console.log('MY_BLOG:', page.url());
    await page.goto('https://blog.naver.com/GoBlogWrite.naver');
    await page.waitForLoadState('domcontentloaded');
    const f = await (async () => {
      for (let i = 0; i < 30; i++) { const fr = editor(page); if (fr && (await titleLoc(fr).count())) return fr; await page.waitForTimeout(500); }
    })();
    if (!f) { console.log('EDITOR_NOT_FOUND (작성 중인 글 이어쓰기 팝업 등이 떴는지 화면 확인)'); return done(); }
    const help = f.locator('button[class*="help"][class*="close"]').first();
    if (await help.count()) { await help.click().catch(() => {}); console.log('HELP_CLOSED'); }
    console.log('EDITOR_READY:', page.url());
    done();
  },

  async title(text) {
    if (!text) throw new Error('제목을 주세요');
    const { page } = await connect();
    const f = editor(page);
    await titleLoc(f).click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.insertText(sanitize(text));
    await page.waitForTimeout(500);
    console.log('TITLE:', (await titleLoc(f).innerText()).trim());
    done();
  },

  async body(file) {
    const lines = fs.readFileSync(file, 'utf8').replace(/\r/g, '').trimEnd().split('\n').map(sanitize);
    const { page } = await connect();
    const f = editor(page);
    const t0 = (await titleLoc(f).innerText()).trim();
    const len = async () => (await f.locator('.se-component.se-text').allInnerTexts()).join('').trim().length;
    // 본문 컴포넌트 안에서 Ctrl+A → Delete 하면 본문만 지워진다. 남는 21자는 안내 문구.
    for (let i = 0; i < 3 && (await len()) > 25; i++) {
      await bodyParas(f).first().click();
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Delete');
      await page.waitForTimeout(600);
    }
    if (t0 && !(await titleLoc(f).innerText()).trim()) {
      await titleLoc(f).click(); await page.keyboard.insertText(t0); console.log('TITLE_RESTORED');
    }
    await bodyParas(f).first().click();
    await page.waitForTimeout(300);
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]) await page.keyboard.insertText(lines[i]);
      if (i < lines.length - 1) await page.keyboard.press('Enter');
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(800);
    // 검증: 빈 줄 빼고 줄 수·내용 비교
    const want = lines.map(s => s.trim()).filter(Boolean);
    const got = (await f.locator('.se-component.se-text').allInnerTexts()).join('\n').split('\n').map(s => s.trim()).filter(Boolean);
    const diff = want.filter((w, i) => got[i] !== w);
    console.log(`BODY_LINES want=${want.length} got=${got.length} mismatched=${diff.length}`);
    diff.slice(0, 5).forEach(d => console.log('  MISMATCH:', d));
    console.log('TITLE:', (await titleLoc(f).innerText()).trim());
    done();
  },

  async photo(img, n = '1') {
    if (!img || !fs.existsSync(img)) throw new Error('이미지 파일이 없어요: ' + img);
    const { page } = await connect();
    const f = editor(page);
    const before = await f.locator('.se-component.se-image').count();
    const p = bodyParas(f).nth(Number(n));
    console.log('AFTER_LINE:', (await p.innerText()).trim().slice(0, 40));
    await p.click();
    await page.keyboard.press('End');
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser', { timeout: 15000 }),
      f.locator('button.se-image-toolbar-button, button[data-name="image"]').first().click(),
    ]);
    await chooser.setFiles(path.resolve(img));
    for (let i = 0; i < 60 && (await f.locator('.se-component.se-image').count()) <= before; i++) await page.waitForTimeout(1000);
    await page.waitForTimeout(2000);
    console.log('IMAGES:', await f.locator('.se-component.se-image').count());
    done();
  },

  async shot(out) {
    const { page } = await connect();
    await page.screenshot({ path: out });
    console.log('SAVED:', out);
    done();
  },
};

const [cmd, ...args] = process.argv.slice(2);
if (!cmds[cmd]) { console.log('명령: launch | status | write | title | body | photo | shot'); process.exit(1); }
cmds[cmd](...args).catch(e => { console.log('ERROR:', e.message); process.exit(1); });
