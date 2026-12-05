/* BrainSkillz v7.1 UI test (headless Chrome, phone-sized, a real local server on a temp folder). Test code only; the real code is never in this file.
 * Covers: game first, hidden chat only after Settings > Redeem, redeem signed in AND as a guest, phone-keyboard habits, wrong code,
 * chat works (send/receive/ticks), PRIVACY (every way of leaving removes the chat in the same task and lands mid-game), the controller
 * button / Back / shake / 3 s hold, the disguise round saving nothing, Back in the browser and in the (mocked) Android shell, one
 * sign-in per phone (restart, days later), Account > Log out, nothing auto-deleted, challenge alert overlay, 1v1, a bot-played level.
 * Usage: TEST_NODE_MODULES=<dir with puppeteer-core> node tools/ui-test/bs7.cjs */
const { spawn } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
const ROOT = path.join(__dirname, '..', '..');
const API_PORT = 3984, WEB_PORT = 8094, CODE = 'TestCode#2026';
const OUT = process.env.SHOTS || path.join(os.tmpdir(), 'bs7-shots');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 300)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };

(async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-bs7-'));
  const startApi = (extra) => spawn(process.execPath, ['server.js'], { cwd: path.join(ROOT, 'server'), env: { ...process.env, PORT: API_PORT, DATA_DIR: data, RING_COOLDOWN_MS: '1500', ALLOWED_ORIGINS: `http://127.0.0.1:${WEB_PORT}`, ...extra }, stdio: ['ignore', 'inherit', 'inherit'] });
  let srv = startApi({});
  const web = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    if (p === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end(`window.MYCHAT_API="http://127.0.0.1:${API_PORT}";window.MYCHAT_VERSION="7.2.1";`); }
    const f = path.join(ROOT, 'docs', p);
    if (!f.startsWith(path.join(ROOT, 'docs')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('nf'); }
    s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); s.setHeader('Service-Worker-Allowed', '/'); fs.createReadStream(f).pipe(s);
  }).listen(WEB_PORT);
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${API_PORT}/health`)).ok) break; } catch (e) { /* not up yet */ } await sleep(500); }
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  async function phone(name) {
    const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
    await p.emulate({ viewport: MOBILE, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36' });
    await p.evaluateOnNewDocument(() => { document.hasFocus = () => true; });
    p.on('pageerror', (e) => errs.push(name + ' pageerror: ' + e.message));
    p.on('console', (m) => { const x = m.text(); if (m.type() === 'error' && !/favicon|Failed to load resource|GPU stall|swiftshader/i.test(x)) errs.push(name + ' console: ' + x.slice(0, 200)); });
    p.on('dialog', (d) => d.dismiss());
    return { ctx, p };
  }
  const wf = (p, fn, ms = 20000, arg) => p.waitForFunction(fn, { timeout: ms, polling: 100 }, arg).catch((e) => { e.message = 'wait failed for: ' + String(fn).slice(0, 110); throw e; });
  const url = `http://127.0.0.1:${WEB_PORT}/index.html`;
  const state = (p) => p.evaluate(() => (window.MC && MC.stealth ? MC.stealth.state() : 'none'));
  const MOCK = () => { window.__cov = []; window.Capacitor = { isNativePlatform: () => false, getPlatform: () => 'web', Plugins: {} }; };
  async function boot(p) { await p.goto(url, { waitUntil: 'domcontentloaded' }); await wf(p, () => window.__bsBooted === true && !document.getElementById('bs-splash'), 40000); }
  const click = (p, sel) => p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, sel);
  const errText = (p) => p.evaluate(() => [...document.querySelectorAll('.g-dim.on .g-err')].map((e) => e.textContent).join(''));
  async function signup(p, user, name) {
    await boot(p);
    await p.evaluate(() => BS.ui.openSignIn());
    await p.waitForSelector('#f-user', { visible: true });
    await click(p, '[data-act=signin-switch]');
    await sleep(450);
    await p.focus('#f-user'); await p.type('#f-user', user); await p.focus('#f-name'); await p.type('#f-name', name); await p.focus('#f-pass'); await p.type('#f-pass', 'secret-pass-1');
    await click(p, '[data-act=signin-go]');
    await wf(p, () => BS.sync.signedIn() && MC.S.running, 40000).catch(async (e) => { console.log('   signup stuck:', JSON.stringify(await p.evaluate(() => ({ si: BS.sync.signedIn(), run: MC.S.running, off: BS.ui.offline }))), await errText(p)); throw e; });
  }
  async function openRedeem(p) {
    await p.evaluate(() => BS.ui.closeAll()); await sleep(250);
    await p.evaluate(() => BS.ui.openRedeem());
    await p.waitForSelector('#rc-input', { visible: true }); await sleep(380);       // the dialog focuses its field after 250 ms
    await p.focus('#rc-input');
  }
  async function redeem(p, code) {
    await openRedeem(p);
    await p.type('#rc-input', code, { delay: 12 });
    await click(p, '[data-act=redeem-go]');
  }
  const chat = (p, ms) => wf(p, () => MC.stealth.state() === 'chat', ms || 60000).catch(() => {});
  async function login(p, user, load) {                          // sign in to an account made earlier
    if (load !== false) { if (!(await p.evaluate(() => window.__bsBooted === true).catch(() => false))) await boot(p); }
    await p.evaluate(() => BS.ui.openSignIn()); await p.waitForSelector('#f-user', { visible: true }); await sleep(380);
    await p.type('#f-user', user); await p.type('#f-pass', 'secret-pass-1'); await click(p, '[data-act=signin-go]');
    await wf(p, () => BS.sync.signedIn() && MC.S.running, 40000); await sleep(600);
  }
  async function logOut(p) {                                     // as a person does it: Settings > Account > Log out > Log out
    await p.evaluate(() => { BS.play.reset(); BS.ui.closeAll(); BS.ui.show('home'); }); await sleep(300);
    await click(p, '[data-act=settings]'); await sleep(350); await click(p, '[data-act=account]'); await sleep(350); await click(p, '[data-act=logout]'); await sleep(350);
    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await click(p, '[data-act=so-yes]'); await nav;
    await wf(p, () => window.__bsBooted === true && !document.getElementById('bs-splash'), 40000); await sleep(500);
  }
  const health = async () => { for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${API_PORT}/health`)).ok) return; } catch (e) { /* not up yet */ } await sleep(500); } };
  const leaveChat = async (p) => { await p.evaluate(() => { if (MC.stealth.state() === 'chat') MC.stealth.hide('away'); }); await sleep(250); };
  try {
    const A = await phone('A'); const a = A.p; await a.evaluateOnNewDocument(MOCK);
    await boot(a);
    t('opens on the game, not on a chat or login', (await state(a)) === 'decoy' && await a.evaluate(() => !document.getElementById('game').classList.contains('hidden') && !document.getElementById('app')?.offsetParent));
    t('title/branding is BrainSkillz', await a.evaluate(() => document.title === 'BrainSkillz'));
    t('home shows Singleplayer + Multiplayer and six round buttons', await a.evaluate(() => /Singleplayer/.test(document.getElementById('view-home').innerText) && /Multiplayer/.test(document.getElementById('view-home').innerText) && document.querySelectorAll('#view-home .g-circle').length === 6));
    t('no call/ring/sky/meteor/galaxy/chat words anywhere on the game screen', await a.evaluate(() => !/\b(call|ring|sky|meteor|galaxy|chat)\b/i.test(document.getElementById('game').innerText)));
    // Settings > Redeem code, by tapping like a person
    await click(a, '[data-act=settings]'); await sleep(350); await click(a, '[data-act=redeem]'); await a.waitForSelector('#rc-input', { visible: true });
    const attrs = await a.$eval('#rc-input', (e) => ({ cap: e.getAttribute('autocapitalize'), corr: e.getAttribute('autocorrect'), spell: e.getAttribute('spellcheck'), comp: e.getAttribute('autocomplete'), type: e.type }));
    t('code field: autocapitalize, autocorrect, spellcheck, autocomplete are all off', attrs.cap === 'off' && attrs.corr === 'off' && attrs.spell === 'false' && attrs.comp === 'off', attrs);

    // two accounts; the first right code sets the shared key
    await signup(a, 'bsa', 'Ann');
    t('signed in (optional) and still on the game', (await state(a)) === 'decoy');
    await redeem(a, CODE); await chat(a);
    t('signed in: the right code opens the hidden chat', (await state(a)) === 'chat', await errText(a));
    await sleep(800);
    const B = await phone('B'); const b = B.p; await b.evaluateOnNewDocument(MOCK);
    await signup(b, 'bsb', 'Ben'); await redeem(b, CODE); await chat(b);
    t('second account: the same code opens the chat', (await state(b)) === 'chat', await errText(b));
    await sleep(800);
    await wf(a, () => MC.S.users.size === 2, 20000);
    await a.evaluate(() => { const p = [...MC.S.users.keys()].find((k) => k !== MC.S.uid); MC.ui.openChat(p); });
    await wf(a, () => !!MC.S.current, 10000);
    await a.type('#input', 'hello from A'); await sleep(300); await a.$eval('#btn-send', (e) => e.click());
    await wf(b, () => [...MC.S.byId.values()].some((m) => m.t === 'hello from A'), 20000);
    await wf(a, () => [...MC.S.byId.values()].some((m) => m.t === 'hello from A' && m.status === 2), 20000);
    t('chat works: B received it, A sees the seen tick', true);
    await b.type('#input', 'reply from B'); await sleep(300); await b.$eval('#btn-send', (e) => e.click());
    await wf(a, () => [...MC.S.byId.values()].some((m) => m.t === 'reply from B'), 20000);
    t('chat works both ways', true);
    await a.screenshot({ path: path.join(OUT, 'a-chat.png') });
    // ---------- BACK TO THE GAME: header button, Back, 3 second hold, shake, app resume: all land mid-game, nothing is saved ----------
    await a.evaluate(() => { BS.store.set((s) => { s.stars[1] = 3; s.stars[2] = 4; s.best[1] = 70; s.brains = 11; s.xp = 90; s.clears = 2; s.intro = { fail: 1, stars: 1 }; }, true); });
    await sleep(900);
    const progress = (p) => p.evaluate(() => { const s = BS.store.get(); return JSON.stringify([s.stars, s.best, s.brains, s.xp, s.streak, s.clears, s.dailyDone, s.lastChest]); });
    const before = await progress(a);
    const midNow = () => ({ st: MC.stealth.state(), app: !!document.getElementById('app'), p: BS.test.peek(), body: !!document.querySelector('#game .g-play .g-body[data-game]'), shown: !document.getElementById('game').classList.contains('hidden'), over: !!document.querySelector('.g-card-screen, .g-dim, .g-tut') });
    const isMid = (m) => !!(m.st === 'decoy' && !m.app && m.body && m.shown && !m.over && m.p && m.p.kind === 'cover' && m.p.n === 3 && m.p.round >= 1 && m.p.started && m.p.time > 0.1);
    const openChatA = async () => {
      if ((await state(a)) !== 'chat') { await redeem(a, CODE); await chat(a); await sleep(700); }
      await a.evaluate(() => { if (!MC.S.current) MC.ui.openChat([...MC.S.users.keys()].find((k) => k !== MC.S.uid)); }); await sleep(450);
    };
    const record = () => a.evaluate(() => { window.__fr = []; let n = 0; const f = () => { window.__fr.push({ st: MC.stealth.state(), app: !!document.getElementById('app'), mid: !!document.querySelector('#game .g-play .g-body[data-game]') && !document.getElementById('game').classList.contains('hidden') }); if (++n < 900) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const frames = () => a.evaluate(() => window.__fr);
    const noFlash = (fr) => { const i = fr.findIndex((x) => x.st === 'decoy'); return i >= 0 && fr.slice(i).every((x) => !x.app && x.mid); };
    await openChatA();
    const btn = await a.evaluate(() => { const b = document.getElementById('btn-game'), r = b.getBoundingClientRect(), hd = b.closest('.ch-head').getBoundingClientRect(); return { w: r.width, h: r.height, left: r.left - hd.left, first: b.parentElement.firstElementChild === b, svg: !!b.querySelector('svg path'), text: b.textContent.trim() }; });
    t('chat header: controller button top-left, 44 px, drawn icon (no emoji)', btn.w >= 44 && btn.h >= 44 && btn.left < 20 && btn.first && btn.svg && btn.text === '', btn);
    await a.screenshot({ path: path.join(OUT, 'a-chat-button.png') });
    const leaveBy = {
      'controller button': async () => { await a.tap('#btn-game'); },
      'back button (browser)': async () => { await a.evaluate(() => history.back()); },
      '3 second hold': async () => { const r = await a.evaluate(() => { const x = document.querySelector('#chat .ch-head').getBoundingClientRect(); return { x: x.left + x.width * 0.45, y: x.top + x.height / 2 }; }); await a.touchscreen.touchStart(r.x, r.y); await sleep(3500); await a.touchscreen.touchEnd(); },
      'shake': async () => { await a.evaluate(async () => { for (let i = 0; i < 8; i++) { window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: i % 2 ? 25 : -25, y: i % 2 ? 20 : -20, z: 9 } })); await new Promise((r) => setTimeout(r, 90)); } }); },
      'app resume (__gxAway, __gxBack)': async () => { await a.evaluate(() => { window.__gxAway(); window.__gxBack(); }); },
    };
    for (const [name, go] of Object.entries(leaveBy)) {
      await openChatA(); await record(); await go(); await sleep(700);
      const m = await a.evaluate(midNow);
      t(name + ': chat -> straight into a round of the current level, already under way', isMid(m), m);
      const fr = await frames();
      t(name + ': no frame with the chat or without the game after leaving', noFlash(fr), { n: fr.length, bad: fr.filter((x) => x.st === 'decoy' && (x.app || !x.mid)).length });
      await sleep(500);
      const m2 = await a.evaluate(midNow);
      t(name + ': the clock is running', !!(m2.p && m.p && m2.p.time > m.p.time), [m.p, m2.p]);
    }
    await a.screenshot({ path: path.join(OUT, 'a-midgame.png') });
    await a.evaluate(() => history.back()); await sleep(500);
    t('leaving the disguise round with Back: level list, nothing lost', await a.evaluate(() => !BS.play.active() && BS.ui.screen() === 'levels') && (await progress(a)) === before, [before, await progress(a)]);
    await openChatA();
    await a.evaluate(() => { BS.autoBot = { speed: 0, onFail: () => 'abort' }; BS.play.last = null; MC.stealth.hide('game'); });
    await wf(a, () => !!document.querySelector('[data-screen=results]'), 30000).catch(() => {});
    const fin = await a.evaluate(() => { BS.autoBot = null; return { last: BS.play.last && { kind: BS.play.last.session.kind, stars: BS.play.last.res.stars, n: BS.play.last.session.n }, text: (document.querySelector('[data-screen=results]') || {}).innerText }; });
    t('finishing the disguise round shows a normal results screen', !!fin.last && fin.last.kind === 'cover' && fin.last.stars >= 1 && /LEVEL 3/.test(fin.text) && /CONGRATS/.test(fin.text), fin);
    await sleep(900); await a.evaluate(() => BS.store.flush());
    t('...and saves nothing: stars, best, Brains, XP, streak, clears unchanged', (await progress(a)) === before, [before, await progress(a)]);
    await a.evaluate(() => { BS.play.leaveResults && BS.play.leaveResults(); BS.ui.show('home'); });

    // ---------- PRIVACY: every way of leaving removes the chat in the same task ----------
    const shown = (p) => p.evaluate(() => ({ state: MC.stealth.state() }));
    const ways = {
      'visibilitychange (hidden)': () => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); },
      'pagehide': () => window.dispatchEvent(new Event('pagehide')),
      'blur': () => window.dispatchEvent(new Event('blur')),
      'freeze': () => window.dispatchEvent(new Event('freeze')),
      'shell __gxAway': () => window.__gxAway(),
    };
    const unhide = () => a.evaluate(() => { try { delete document.hidden; delete document.visibilityState; } catch (e) { /* ignore */ } document.dispatchEvent(new Event('visibilitychange')); });
    for (const [name, fire] of Object.entries(ways)) {
      await unhide();
      if ((await shown(a)).state !== 'chat') { await redeem(a, CODE); await chat(a); await sleep(900); }
      const r = await a.evaluate((src) => new Promise((res) => {
        const before = { app: !!document.getElementById('app'), st: MC.stealth.state() };
        (new Function('return (' + src + ')'))()();
        const pk = BS.test.peek();
        const sync = { app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length, st: MC.stealth.state(), game: !document.getElementById('game').classList.contains('hidden'), mid: !!(pk && pk.kind === 'cover' && pk.round >= 1 && document.querySelector('.g-play .g-body[data-game]')) };
        const frames = []; const f = (n) => { frames.push({ app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length }); if (n < 12) requestAnimationFrame(() => f(n + 1)); else res({ before, sync, frames }); };
        requestAnimationFrame(() => f(0));
      }), fire.toString());
      t(name + ': same task: chat gone, a round of a game is on screen', r.before.app && !r.sync.app && r.sync.rows === 0 && r.sync.st === 'decoy' && r.sync.game && r.sync.mid, r);
      await unhide();
      t(name + ': coming back, the round is still running (not paused, not lost)', await a.evaluate(() => { const p = BS.test.peek(); return !!(p && p.kind === 'cover') && !document.querySelector('.g-dim'); }));
      t(name + ': none of the next 12 frames has chat painted', r.frames.every((x) => !x.app && x.rows === 0));
    }
    await unhide(); await leaveChat(a);

    // ---------- redeem, signed in, the way phones type ----------
    await redeem(a, 'wrong-code-1'); await wf(a, () => /Invalid code/.test((document.querySelector('.g-dim.on .g-err') || {}).textContent || ''), 40000).catch(() => {});
    t('a wrong code says "Invalid code" and stays in the game', /Invalid code/.test(await errText(a)) && (await state(a)) === 'decoy', await errText(a));
    await openRedeem(a); await a.type('#rc-input', 'TestCo', { delay: 30 }); await sleep(1600); await a.type('#rc-input', 'de#2026', { delay: 30 });
    await click(a, '[data-act=redeem-go]'); await chat(a);
    t('slow typing with a pause, then Redeem: opens the chat', (await state(a)) === 'chat', await errText(a));
    await leaveChat(a);
    await openRedeem(a); await a.type('#rc-input', ' TestCode#2026 ', { delay: 20 }); await click(a, '[data-act=redeem-go]'); await chat(a);
    t('spaces added by the keyboard are trimmed', (await state(a)) === 'chat', await errText(a));
    await leaveChat(a);
    await openRedeem(a); await a.type('#rc-input', CODE, { delay: 20 }); await a.keyboard.press('Enter'); await chat(a);
    t('the keyboard Done/Enter key submits', (await state(a)) === 'chat', await errText(a));
    await leaveChat(a);
    await openRedeem(a); await a.type('#rc-input', CODE, { delay: 20 }); await chat(a, 30000);
    t('typing the full code is enough (no button needed once the length is known)', (await state(a)) === 'chat', await errText(a));
    await leaveChat(a);

    // ---------- redeem as a guest on this device (a fresh phone, never signed in) ----------
    const G = await phone('G'); const g = G.p; await g.evaluateOnNewDocument(MOCK);
    await boot(g);
    await redeem(g, 'nope-nope'); await g.waitForSelector('.g-dim.on #f-user', { visible: true, timeout: 8000 }).catch(() => {});
    t('guest: Redeem leads to a sign-in step in the same box (not a dead end)', !!(await g.$('.g-dim.on #f-user')) && /guest/i.test(await g.evaluate(() => document.querySelector('.g-dim.on').innerText)));
    await sleep(350); await g.type('#f-user', 'bsa'); await g.type('#f-pass', 'wrong-pass'); await click(g, '[data-act=signin-go]');
    await wf(g, () => !!(document.querySelector('.g-dim.on .g-err') || {}).textContent, 30000).catch(() => {});
    t('guest: a wrong password is reported and nothing opens', (await errText(g)).length > 3 && (await state(g)) === 'decoy', await errText(g));
    await g.$eval('#f-pass', (e) => { e.value = ''; }); await g.type('#f-pass', 'secret-pass-1'); await click(g, '[data-act=signin-go]');
    await wf(g, () => /Invalid code/.test((document.querySelector('.g-dim.on .g-err') || {}).textContent || ''), 60000).catch(() => {});
    t('guest with a wrong code: signed in, then "Invalid code", still in the game', /Invalid code/.test(await errText(g)) && (await state(g)) === 'decoy' && await g.evaluate(() => BS.sync.signedIn()), await errText(g));
    const G2 = await phone('G2'); const g2 = G2.p; await g2.evaluateOnNewDocument(MOCK);
    await boot(g2);
    await redeem(g2, CODE); await g2.waitForSelector('.g-dim.on #f-user', { visible: true, timeout: 8000 });
    t('guest: the typed code is not saved anywhere on the device', await g2.evaluate((c) => !Object.values({ ...localStorage }).concat(Object.values({ ...sessionStorage })).some((v) => String(v).includes(c)) && !location.href.includes(c) && !JSON.stringify(history.state || {}).includes(c), CODE));
    await sleep(350); await g2.type('#f-user', 'bsa'); await g2.type('#f-pass', 'secret-pass-1'); await click(g2, '[data-act=signin-go]'); await chat(g2);
    t('guest with the right code: one sign-in, then the chat opens by itself', (await state(g2)) === 'chat', await errText(g2));
    await G.ctx.close(); await G2.ctx.close();

    // ---------- shell cover, cold start ----------
    await unhide();
    await a.evaluate(() => { window.Capacitor = { isNativePlatform: () => true, Plugins: { GalaxyRing: { coverOff: (x) => { window.__cov.push({ chatRows: document.querySelectorAll('#msgs .row').length, hasApp: !!document.getElementById('app'), st: MC.stealth.state(), theme: x && x.theme }); return Promise.resolve(); }, getToken: () => Promise.reject(new Error('x')), addListener: () => {} } } }; window.__cov.length = 0; window.__gxBack(); });
    await sleep(900);
    const cov = await a.evaluate(() => window.__cov.slice());
    t('shell cover is lifted only while the game shows (no chat in the page)', cov.length >= 1 && cov.every((c) => c.chatRows === 0 && !c.hasApp && c.st === 'decoy' && /^(light|dark)$/.test(c.theme)), cov);
    await a.reload({ waitUntil: 'domcontentloaded' }); await wf(a, () => window.__bsBooted === true, 40000);
    t('cold start: back on the game, no chat in the page, key not in memory', await a.evaluate(() => !document.getElementById('app') && !MC.core.keyReady() && MC.stealth.state() === 'decoy'));
    t('nothing on the device holds the code', await a.evaluate((c) => !Object.values({ ...localStorage }).concat(Object.values({ ...sessionStorage })).some((v) => String(v).includes(c)), CODE));

    // ---------- Back in the browser: one screen at a time ----------
    await wf(a, () => !document.getElementById('bs-splash'), 20000);
    const where = () => a.evaluate(() => ({ screen: BS.ui.screen(), top: [...document.querySelectorAll('.g-dim.on:not(.under) .g-dlg-h')].map((e) => e.textContent).join('|'), n: document.querySelectorAll('.g-dim.on').length, play: BS.play.active(), results: !!document.querySelector('[data-screen=results]'), toast: (document.querySelector('.g-toast') || {}).textContent || '', st: MC.stealth.state() }));
    const back = async () => { await a.evaluate(() => history.back()); await sleep(450); return where(); };
    await a.tap('[data-act=settings]'); await sleep(400);
    let w = await back();
    t('Back closes a dialog first', w.n === 0 && w.screen === 'home', w);
    await a.tap('[data-act=settings]'); await sleep(350); await click(a, '[data-act=redeem]'); await sleep(450);
    t('a Settings sub-screen covers Settings', (await where()).top === 'Redeem code' && (await where()).n === 2, await where());
    w = await back();
    t('Back on a sub-screen returns to Settings', w.top === 'Settings' && w.n === 1, w);
    await click(a, '[data-act=account]'); await sleep(400);
    t('Settings > Account shows the player name and "Log out"', await a.evaluate(() => { const d = document.querySelector('.g-dim.on:not(.under)'); return /Account/.test(d.innerText) && d.querySelector('[data-player]').textContent === 'bsa' && /Log out/.test(d.querySelector('[data-act=logout]').textContent); }), await where());
    await a.screenshot({ path: path.join(OUT, 'a-account.png') });
    await click(a, '[data-act=logout]'); await sleep(400);
    w = await back();
    t('Back on "Log out?" returns to Account, still signed in', w.top === 'Account' && await a.evaluate(() => BS.sync.signedIn()), w);
    await back(); w = await back();
    t('...then Settings, then Home', w.n === 0 && w.screen === 'home', w);
    await a.evaluate(() => BS.ui.show('levels', 3)); await sleep(300); w = await back();
    t('Back on the level list goes home', w.screen === 'home', w);
    await a.evaluate(() => { BS.ui.show('levels', 3); BS.play.startLevel(3); return true; }); await sleep(450); w = await back();
    t('Back on a level card goes to the level list', !w.play && w.screen === 'levels', w);
    await a.evaluate(() => { BS.play.startLevel(3); return true; }); await sleep(450); await click(a, '.g-card-screen'); await sleep(600); w = await back();
    t('Back during a mini-game goes to the level list (the app stays open)', !w.play && w.screen === 'levels' && w.st === 'decoy', w);
    await a.evaluate(() => { BS.play.startLevel(3); return true; }); await sleep(450); await click(a, '.g-card-screen'); await sleep(600); await a.evaluate(() => BS.play.pause()); await sleep(400); w = await back();
    t('Back on the pause box closes only the box', w.play && w.n === 0, w);
    await back();
    await a.evaluate(() => { BS.autoBot = { speed: 0 }; BS.play.last = null; BS.play.startLevel(3); return true; });
    await wf(a, () => !!document.querySelector('[data-screen=results]'), 30000).catch(() => {}); await a.evaluate(() => { BS.autoBot = null; }); await sleep(500); w = await back();
    t('Back on the results screen goes to the level list', !w.results && w.screen === 'levels', w);
    await back(); w = await back();
    t('Back on Home: only a toast, the app stays', w.screen === 'home' && w.toast === 'Press back again to exit' && w.st === 'decoy' && await a.evaluate(() => location.pathname.endsWith('index.html')), w);
    await sleep(2400); w = await back();
    t('after 2 seconds the next Back asks again', w.toast === 'Press back again to exit', w);
    await a.screenshot({ path: path.join(OUT, 'a-exit-toast.png') });
    await a.evaluate(() => { setTimeout(() => history.back(), 0); }); await sleep(1500);
    t('a second Back within 2 seconds leaves', !/index\.html/.test(a.url()), a.url());
    await boot(a); await wf(a, () => BS.sync.signedIn() && MC.S.running, 40000);
    t('...and opening again: still signed in, on the game, chat closed', await a.evaluate(() => MC.stealth.state() === 'decoy' && !MC.core.keyReady() && !document.getElementById('app')));
    // Back while the code is being checked must not open the chat afterwards
    await openRedeem(a); await a.type('#rc-input', 'TestCode#202', { delay: 10 }); await a.type('#rc-input', '6'); await click(a, '[data-act=redeem-go]'); await sleep(40);
    await a.evaluate(() => history.back()); await sleep(6000);
    t('Back while "Checking": stays in the game, nothing opens later', (await state(a)) === 'decoy' && await a.evaluate(() => !document.querySelector('.g-dim') && !document.getElementById('app')?.offsetParent), await where());

    // ---------- challenge alert (wake-up) ----------
    await wf(a, () => BS.sync.signedIn() && MC.S.running, 40000).catch(() => {});
    await b.evaluate(() => { MC.stealth.hide('away'); BS.play.reset(); BS.ui.show('home'); }).catch(() => {});
    await a.evaluate(() => MC.ring.ring()).catch((e) => console.log('ring err', e.message));
    await wf(b, () => !!document.getElementById('ring-ov'), 15000).catch(() => {});
    const ov = await b.evaluate(() => { const o = document.getElementById('ring-ov'); return o ? { text: o.innerText, kiko: !!o.querySelector('.kiko-svg'), play: !!o.querySelector('.bs-al-play'), later: !!o.querySelector('.bs-al-later') } : null; });
    t('alert overlay: daily-challenge text, Kiko, Play + Later', !!ov && /Your daily challenge ends soon!/.test(ov.text) && ov.kiko && ov.play && ov.later, ov);
    t('alert overlay has no call/ring/meteor/sky words', !!ov && !/\b(call|calling|ring|ringing|meteor|sky|galaxy|chat)\b/i.test(ov.text), ov);
    await sleep(900); await b.screenshot({ path: path.join(OUT, 'b-alert.png') });
    await b.click('.bs-al-later');
    await wf(b, () => !document.getElementById('ring-ov'), 5000).catch(() => {});
    t('Later closes the alert', await b.evaluate(() => !document.getElementById('ring-ov')));

    // ---------- 1v1 ----------
    await wf(b, () => BS.sync.signedIn(), 20000);
    const lv = await a.evaluate(async () => { const j = await BS.sync.post('match/new', { level: 1 }); return j.match; });
    t('1v1: a challenge is created for the other player', lv && lv.level === 1 && lv.seed.length === 12, lv);
    await b.evaluate(() => BS.ui.show('multi')); await b.waitForSelector('[data-act=vs-play]', { timeout: 15000 }).catch(() => {});
    t('1v1: the other player sees it as their turn', !!(await b.$('[data-act=vs-play]')));
    // a waiting challenge is not touched by the disguise round
    await redeem(b, CODE); await chat(b); await b.evaluate(() => { BS.autoBot = { speed: 0, onFail: () => 'abort' }; MC.stealth.hide('game'); });
    await wf(b, () => !!document.querySelector('[data-screen=results]'), 30000).catch(() => {});
    await b.evaluate(() => { BS.autoBot = null; BS.play.leaveResults && BS.play.leaveResults(); });
    const open = await b.evaluate(async () => (await BS.sync.post('match/list', {})).matches[0]);
    t('1v1: finishing a disguise round leaves the open challenge unplayed', !!open && !open.mine, open);
    await b.evaluate(() => BS.ui.show('multi')); await b.waitForSelector('[data-act=vs-play]', { timeout: 15000 }).catch(() => {});
    await b.evaluate(() => { BS.store.set((s) => { s.intro = { fail: 1, stars: 1 }; }); BS.autoBot = { speed: 0 }; document.querySelector('[data-act=vs-play]').click(); });
    await wf(b, () => !!document.querySelector('[data-screen=results]'), 30000).catch(() => {});
    await sleep(1500);
    const mt = await b.evaluate(async () => { BS.autoBot = null; const j = await BS.sync.post('match/list', {}); return j.matches[0]; });
    t('1v1: played through the real screens and the score was sent', mt && mt.result === 'waiting' && mt.mine && mt.mine.score > 0, mt);
    await b.evaluate(() => { BS.play.backResults && BS.play.backResults(); });

    // ---------- a level played by the bot, through the real UI code ----------
    await b.evaluate(() => BS.ui.show('home'));
    const res = await b.evaluate(() => BS.test.runLevel(1, { speed: 0 }));
    t('bot clears level 1 with stars', res && res.ok !== false && (res.stars || 0) >= 1, res);
    await wf(b, () => true);
    await b.evaluate(() => BS.sync.run()); await sleep(900);
    const synced = await a.evaluate(() => true);
    t('progress sync runs without error', synced && await b.evaluate(() => (BS.store.get().stars[1] || 0) >= 1));

    // ---------- desktop: the same button, same place ----------
    const D = await phone('D'); const dk = D.p; await dk.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36'); await dk.setViewport({ width: 1280, height: 800 });
    await login(dk, 'bsa'); await redeem(dk, CODE); await chat(dk); await sleep(900);
    await dk.evaluate(() => { if (!MC.S.current) MC.ui.openChat([...MC.S.users.keys()].find((k) => k !== MC.S.uid)); }); await sleep(600);
    const dbtn = await dk.evaluate(() => { const b = document.getElementById('btn-game'), r = b.getBoundingClientRect(), hd = b.closest('.ch-head').getBoundingClientRect(); return { w: r.width, h: r.height, left: Math.round(r.left - hd.left), top: Math.round(r.top - hd.top), shown: getComputedStyle(b).display !== 'none' }; });
    t('desktop: controller button top-left of the chat header, 44 px', dbtn.shown && dbtn.w >= 44 && dbtn.h >= 44 && dbtn.left < 30, dbtn);
    await dk.screenshot({ path: path.join(OUT, 'd-chat.png') });
    const hr = await dk.evaluate(() => { const r = document.querySelector('#chat .ch-head').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height / 2 }; });
    await dk.mouse.click(10 + (await dk.evaluate(() => document.getElementById('btn-game').getBoundingClientRect().left)), hr.y); await sleep(600);
    t('desktop: one click -> mid-game', await dk.evaluate(() => MC.stealth.state() === 'decoy' && !document.getElementById('app') && BS.test.peek()?.kind === 'cover'));
    await redeem(dk, CODE); await chat(dk); await sleep(700);
    await dk.mouse.move(hr.x, hr.y); await dk.mouse.down(); await sleep(3500); await dk.mouse.up(); await sleep(300);
    t('desktop: 3 second mouse hold -> mid-game', await dk.evaluate(() => MC.stealth.state() === 'decoy' && BS.test.peek()?.kind === 'cover'));
    await redeem(dk, CODE); await chat(dk); await sleep(700);
    await dk.mouse.click(hr.x + 5, hr.y + 200); await sleep(200);
    await dk.goBack({ timeout: 3000 }).catch(() => {}); await sleep(700);
    t('desktop: the real browser Back button in the chat -> mid-game, same page', await dk.evaluate(() => MC.stealth.state() === 'decoy' && BS.test.peek()?.kind === 'cover' && !document.getElementById('app')));
    await dk.goBack({ timeout: 3000 }).catch(() => {}); await sleep(700);
    t('desktop: browser Back again -> the level list', await dk.evaluate(() => !BS.play.active() && BS.ui.screen() === 'levels'));
    await D.ctx.close();

    // ---------- nothing is deleted any more: neither on the server nor on the phone ----------
    const DB = require(path.join(ROOT, 'server', 'node_modules', 'better-sqlite3'));
    const sql = (fn) => { const d = new DB(path.join(data, 'mychat.db')); try { return fn(d); } finally { d.close(); } };
    sql((d) => d.prepare('UPDATE messages SET ts = ts - ?').run(40 * 86400000));
    const nMsg = sql((d) => d.prepare('SELECT COUNT(*) c FROM messages').get().c);
    await boot(a); await wf(a, () => BS.sync.signedIn() && MC.S.running, 40000);
    await redeem(a, CODE); await chat(a); await sleep(700);
    await a.evaluate(() => { MC.ui.openChat([...MC.S.users.keys()].find((k) => k !== MC.S.uid)); }); await sleep(900);
    const shownMsgs = () => a.evaluate(() => ({ mem: MC.S.byId.size, rows: document.querySelectorAll('#msgs .row').length, text: document.getElementById('app').innerText }));
    const m0 = await shownMsgs();
    t('40-day-old messages are shown, and no line about disappearing', nMsg >= 2 && m0.mem === nMsg && m0.rows === nMsg && /hello from A/.test(m0.text) && !/disappear|3 days|safe on the server/i.test(m0.text), { nMsg, m0: { mem: m0.mem, rows: m0.rows } });
    await a.evaluate(() => { const real = Date.now.bind(Date); window.__realNow = real; Date.now = () => real() + 5 * 86400000; MC.ui.chatChanged(); });
    await sleep(12500);                                            // the old device timer ran every 10 s
    const m1 = await shownMsgs();
    t('days later on the same screen: still all there', m1.mem === nMsg && m1.rows === nMsg, { mem: m1.mem, rows: m1.rows });
    await a.evaluate(() => { Date.now = window.__realNow; MC.stealth.hide('game'); });
    await redeem(a, CODE); await chat(a); await sleep(700);
    await a.evaluate(() => { MC.ui.openChat([...MC.S.users.keys()].find((k) => k !== MC.S.uid)); }); await sleep(700);
    t('after going to the game and back: nothing was cleared from the phone', (await shownMsgs()).rows === nMsg && sql((d) => d.prepare('SELECT COUNT(*) c FROM messages').get().c) === nMsg);
    const stored = await a.evaluate(async () => { const all = JSON.stringify([{ ...localStorage }, { ...sessionStorage }]); const dbs = (await indexedDB.databases()).map((x) => x.name); return { leak: /hello from A|reply from B/.test(all), dbs }; });
    t('no readable message is stored on the device', !stored.leak, stored);
    await leaveChat(a);
    await A.ctx.close(); await B.ctx.close();

    // ---------- one sign-in per phone: browser restart, server restart, days later ----------
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bs7-profile-'));
    const launch = () => puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    async function appIn(br, shiftDays) {
      const p = await br.newPage();
      await p.emulate({ viewport: MOBILE, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36' });
      await p.evaluateOnNewDocument((days) => { document.hasFocus = () => true; if (days) { const real = Date.now.bind(Date); Date.now = () => real() + days * 86400000; } }, shiftDays || 0);
      p.on('pageerror', (e) => errs.push('P pageerror: ' + e.message));
      await boot(p); return p;
    }
    let br = await launch(); let q = await appIn(br);
    await login(q, 'bsa', true);
    await br.close();
    let gone0 = new Promise((r) => srv.once('exit', r)); srv.kill(); await gone0; srv = startApi({});
    await health();
    br = await launch(); q = await appIn(br, 3);
    await wf(q, () => BS.sync.signedIn() && MC.S.running, 40000).catch(() => {});
    t('browser restart + server restart + 3 days later: still signed in, no questions', await q.evaluate(() => BS.sync.signedIn() && MC.S.running && !document.querySelector('.g-dim')));
    t('...but the chat is closed: no key until the code is typed', await q.evaluate(() => MC.stealth.state() === 'decoy' && !MC.core.keyReady() && !document.getElementById('app')));
    await redeem(q, 'wrong-code-9'); await wf(q, () => /Invalid code/.test((document.querySelector('.g-dim.on .g-err') || {}).textContent || ''), 40000).catch(() => {});
    t('...a wrong code is still refused', /Invalid code/.test(await errText(q)) && (await state(q)) === 'decoy');
    await redeem(q, CODE); await chat(q);
    t('...and the right code opens it', (await state(q)) === 'chat', await errText(q));
    await leaveChat(q);
    const tok = await q.evaluate(() => MC.api.token);
    const authOf = async (token) => (await (await fetch(`http://127.0.0.1:${API_PORT}/api`, { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: `http://127.0.0.1:${WEB_PORT}` }, body: JSON.stringify({ action: 'users', token }) })).json());
    t('(the session works before logging out)', (await authOf(tok)).ok === true);
    await q.setOfflineMode(true); await q.evaluate(() => { MC.api.socket && MC.api.socket.io.engine.close(); }); await sleep(400);
    await q.evaluate(() => { BS.play.reset(); BS.ui.closeAll(); BS.ui.show('home'); }); await sleep(300);
    await click(q, '[data-act=settings]'); await sleep(350); await click(q, '[data-act=account]'); await sleep(350); await click(q, '[data-act=logout]'); await sleep(350); await click(q, '[data-act=so-yes]');
    await wf(q, () => /needs the internet/.test((document.querySelector('.g-toast') || {}).textContent || ''), 30000).catch(() => {});
    t('Log out without a connection: says so and stays signed in (nothing half-removed)', await q.evaluate((tk) => BS.sync.signedIn() && MC.api.token === tk && /needs the internet/.test((document.querySelector('.g-toast') || {}).textContent || ''), tok));
    await q.setOfflineMode(false); await wf(q, () => MC.api.connected, 30000).catch(() => {});
    await logOut(q);
    t('Log out: signed out, on the game', await q.evaluate(() => !BS.sync.signedIn() && MC.stealth.state() === 'decoy'));
    t('Log out: the session is revoked on the server', (await authOf(tok)).error === 'auth');
    const left = await q.evaluate(async () => {
      const read = () => new Promise((res) => { const r = indexedDB.open('mychat-day', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => { const g = r.result.transaction('k').objectStore('k').count(); g.onsuccess = () => { res(g.result); r.result.close(); }; }; r.onerror = () => res(-1); });
      return { vault: await read(), stars: BS.store.totalStars(), keys: Object.keys(localStorage).filter((k) => k.startsWith('mychat.') && !/settings|mychat\.v4$/.test(k)) };     // v4 = version marker, set again at start
    });
    t('Log out: saved sign-in, progress copy and app data are gone from the device', left.vault === 0 && left.stars === 0 && left.keys.length === 0, left);
    await br.close(); br = await launch(); q = await appIn(br);
    await sleep(1500);
    t('...and it stays logged out after another restart', await q.evaluate(() => !BS.sync.signedIn()));
    await br.close();

    // ---------- the Android app (shell mocked): hardware Back, Keystore storage, alerts setup, log out ----------
    const NATIVE = () => {
      const K = 'zz-mock-keystore';
      document.hasFocus = () => true; window.__cov = []; window.__exits = 0;
      const ok = (v) => () => Promise.resolve(v || {});
      window.__asked = [];
      const note = (name, v) => (a) => { window.__asked.push(a && a.seconds ? name + ':' + a.seconds : name); return Promise.resolve(v || {}); };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
        App: { addListener: (n, f) => { if (n === 'backButton') window.__appBack = f; return { remove() {} }; }, exitApp: () => { window.__exits++; return Promise.resolve(); } },
        GalaxyRing: {
          coverOff: () => { window.__cov.push({ rows: document.querySelectorAll('#msgs .row').length, app: !!document.getElementById('app') }); return Promise.resolve(); },
          getToken: ok({ token: 'mock-fcm-address-0123456789abcdef' }),
          secureSet: (o) => { localStorage.setItem(K, o.value); return Promise.resolve(); }, secureGet: () => Promise.resolve({ value: localStorage.getItem(K) || '' }), secureClear: () => { localStorage.removeItem(K); return Promise.resolve(); },
          forget: () => { sessionStorage.setItem('zz-forgot', '1'); localStorage.removeItem(K); return Promise.resolve(); },
          // what the phone reports (a test changes it through localStorage 'zz-phone'), and a note of every phone screen asked for
          checkSetup: () => Promise.resolve(Object.assign({ notifications: false, allowed: false, fullScreen: true, battery: false, brand: 'realme', sdk: 34, alarmVolume: 1, alarmMax: 10, overlay: false, dnd: false }, JSON.parse(localStorage.getItem('zz-phone') || '{}'))),
          getStarAlerts: ok({ on: true }), setStarAlerts: ok(), requestNotifications: note('requestNotifications', { granted: false }),
          openFullScreenSettings: note('openFullScreenSettings'), requestBatteryExemption: note('requestBatteryExemption'), openAutoStartSettings: note('openAutoStartSettings'), openAppSettings: note('openAppSettings'),
          openChannelSettings: note('openChannelSettings'), openOverlaySettings: note('openOverlaySettings'), openDndSettings: note('openDndSettings'), openSoundSettings: note('openSoundSettings'), testLater: note('testLater'),
          stopRing: ok(), addListener: () => ({ remove() {} }),
        } } };
    };
    const V = await phone('V'); const v1 = V.p; await v1.evaluateOnNewDocument(NATIVE);
    await login(v1, 'bsb', true);
    const vault = () => v1.evaluate(async () => {
      const idb = await new Promise((res) => { const r = indexedDB.open('mychat-day', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => { const g = r.result.transaction('k').objectStore('k').get('s'); g.onsuccess = () => { res(!!g.result); r.result.close(); }; }; r.onerror = () => res(null); });
      return { keystore: (localStorage.getItem('zz-mock-keystore') || '').includes(MC.api.token || '#'), idb };
    });
    let vt = await vault();
    t('Android: the sign-in is kept in the Keystore plugin, not in web storage', vt.keystore && !vt.idb, vt);
    const top = () => v1.evaluate(() => ({ screen: BS.ui.screen(), top: [...document.querySelectorAll('.g-dim.on:not(.under) .g-dlg-h')].map((e) => e.textContent).join('|'), n: document.querySelectorAll('.g-dim.on').length, play: BS.play.active(), exits: window.__exits, toast: (document.querySelector('.g-toast') || {}).textContent || '', st: MC.stealth.state() }));
    const hw = async () => { await v1.evaluate(() => window.__appBack()); await sleep(450); return top(); };
    await wf(v1, () => !!document.querySelector('.g-dim.on .g-dlg-h'), 8000).catch(() => {});
    let x = await top();
    t('Android: the challenge-alert setup box now really opens after signing in', x.top === 'Challenge alerts', x);
    await v1.screenshot({ path: path.join(OUT, 'v-alert-setup.png') });
    x = await hw();
    t('Android Back closes it', x.n === 0 && x.exits === 0, x);
    await v1.tap('[data-act=settings]'); await sleep(350); await click(v1, '[data-act=alerts]'); await sleep(500);
    t('Android: Settings > Challenge alerts opens the setup', (await top()).top === 'Challenge alerts');
    // ---------- the status checklist ----------
    const list = (sel) => v1.evaluate((sel) => [...document.querySelectorAll(sel + ' .rchk')].map((r) => ({ k: r.dataset.check, ok: r.dataset.ok, mark: r.querySelector('.rchk-m')?.textContent, label: r.querySelector('b')?.textContent, fix: !!r.querySelector('.rchk-fix') })), sel);
    const asked = async (fn) => { await v1.evaluate(() => { window.__asked.length = 0; }); await fn(); await sleep(450); return v1.evaluate(() => window.__asked.slice()); };
    const BOX = '.g-dim.on:not(.under)';
    let rows = await list(BOX);
    const row = (k) => rows.find((r) => r.k === k) || {};
    t('Checklist: notifications, full-screen, battery and alarm volume are listed', ['notif', 'full', 'battery', 'volume'].every((k) => row(k).k), rows);
    t('Checklist: ✓ rows have no button, ✗ rows have "Fix"', rows.every((r) => (r.ok === '1' ? r.mark === '✓' && !r.fix : r.mark === '✗' && r.fix)), rows);
    t('Checklist: full-screen ✓, notifications ✗, battery ✗', row('full').ok === '1' && row('notif').ok === '0' && row('battery').ok === '0', rows);
    t('Checklist: the alarm volume level is shown (10% here, so ✗)', row('volume').label === 'Alarm volume: 10%' && row('volume').ok === '0', row('volume'));
    await v1.screenshot({ path: path.join(OUT, 'v-alert-checklist.png') });
    for (const [key, want] of [['notif', 'requestNotifications,openAppSettings'], ['battery', 'requestBatteryExemption'], ['volume', 'openSoundSettings'], ['overlay', 'openOverlaySettings'], ['dnd', 'openDndSettings']]) {
      const got = await asked(() => click(v1, BOX + ' [data-act=fix-' + key + ']'));
      t('Fix (' + key + ') asks the phone for ' + want, got.join() === want, got);
    }
    for (const [key, want] of [['auto', 'openAutoStartSettings'], ['batt', 'openAppSettings'], ['lock', 'openChannelSettings']]) {
      const got = await asked(() => click(v1, BOX + ' [data-act=setup-' + key + ']'));
      t('realme step "' + key + '" opens ' + want, got.join() === want, got);
    }
    t('Lock-screen test: asks the app to ring in 10 seconds', (await asked(() => click(v1, BOX + ' [data-act=setup-locktest]'))).join() === 'testLater:10');
    await v1.evaluate(() => localStorage.setItem('zz-phone', JSON.stringify({ fullScreen: false, notifications: true, allowed: true, battery: true, alarmVolume: 8 })));
    const ringsBefore = sql((d) => d.prepare('SELECT COUNT(*) c FROM rings').get().c);
    let got = await asked(() => click(v1, BOX + ' [data-act=setup-test]'));
    t('Test with full-screen not allowed: opens that exact settings page first, sends nothing', got.join() === 'openFullScreenSettings' && sql((d) => d.prepare('SELECT COUNT(*) c FROM rings').get().c) === ringsBefore, got);
    rows = await list(BOX);
    t('Checklist redraws: full-screen ✗ with Fix, the rest ✓', row('full').ok === '0' && row('full').fix && row('notif').ok === '1' && row('battery').ok === '1' && row('volume').ok === '1' && row('volume').label === 'Alarm volume: 80%', rows);
    t('Fix (full) opens the full-screen page', (await asked(() => click(v1, BOX + ' [data-act=fix-full]'))).join() === 'openFullScreenSettings');
    await v1.evaluate(() => localStorage.setItem('zz-phone', JSON.stringify({ fullScreen: true, notifications: false, allowed: true, battery: true })));
    await v1.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(450);
    t('Alerts allowed but the channel turned down: Fix opens the channel page', (await asked(() => click(v1, BOX + ' [data-act=fix-notif]'))).join() === 'openChannelSettings');
    x = await hw(); t('...Back returns to Settings', x.top === 'Settings', x);
    const r0 = sql((d) => d.prepare('SELECT COUNT(*) c FROM rings').get().c);
    await sleep(1700); await click(v1, BOX + ' [data-act=test-alert]'); await sleep(1500);
    t('Settings > Test challenge alert: the checklist comes up and the test is sent', (await top()).top === 'Challenge alerts' && (await list(BOX)).length >= 4 && sql((d) => d.prepare('SELECT COUNT(*) c FROM rings').get().c) === r0 + 1);
    x = await hw(); t('...Back returns to Settings', x.top === 'Settings', x);
    x = await hw(); t('...and Back again to Home', x.n === 0 && x.screen === 'home', x);
    await v1.evaluate(() => { BS.store.set((s) => { s.intro = { fail: 1, stars: 1 }; }); BS.ui.show('levels', 1); BS.play.startLevel(1); return true; }); await sleep(450); await click(v1, '.g-card-screen'); await sleep(600);
    x = await hw(); t('Android Back in a mini-game: level list', !x.play && x.screen === 'levels' && x.exits === 0, x);
    x = await hw(); t('Android Back on the level list: Home', x.screen === 'home' && x.exits === 0, x);
    x = await hw(); t('Android Back on Home: toast only', x.toast === 'Press back again to exit' && x.exits === 0, x);
    x = await hw(); t('second Back within 2 s: the app exits', x.exits === 1, x);
    await hw(); await sleep(2300); x = await hw();
    t('more than 2 s apart: toast again, no exit', x.exits === 1 && x.toast === 'Press back again to exit', x);
    t('Android: no browser history entries are added', await v1.evaluate(() => !(history.state && history.state.bsTop)));
    await redeem(v1, CODE); await chat(v1); await sleep(700);
    await v1.evaluate(() => { MC.ui.openChat([...MC.S.users.keys()].find((k) => k !== MC.S.uid)); }); await sleep(600);
    x = await hw();
    t('Android Back in the chat: gone at once, mid-game, app not closed', x.st === 'decoy' && x.exits === 1 && await v1.evaluate(() => !document.getElementById('app') && BS.test.peek()?.kind === 'cover'), x);
    x = await hw(); t('Android Back again: level list', !x.play && x.screen === 'levels' && x.exits === 1, x);
    await redeem(v1, CODE); await chat(v1); await sleep(700);
    await v1.evaluate(() => { MC.ui.openSettings(); }); await sleep(700);
    const inChat = await list('.set-list');
    t('Chat settings: the same checklist sits under "Test challenge alert"', inChat.length >= 4 && ['notif', 'full', 'battery'].every((k) => inChat.some((r) => r.k === k)), inChat);
    await v1.screenshot({ path: path.join(OUT, 'v-chat-checklist.png') });
    await v1.evaluate(() => { window.__cov.length = 0; window.__gxAway(); window.__gxBack(); }); await sleep(600);
    const cv = await v1.evaluate(() => ({ cov: window.__cov, mid: BS.test.peek()?.kind === 'cover', app: !!document.getElementById('app') }));
    t('Android: leave the app from the chat and return: mid-game; the cover only lifts without the chat', cv.mid && !cv.app && cv.cov.length >= 1 && cv.cov.every((c) => !c.app && c.rows === 0), cv);
    await v1.reload({ waitUntil: 'domcontentloaded' }); await wf(v1, () => window.__bsBooted === true && !document.getElementById('bs-splash'), 40000); await wf(v1, () => BS.sync.signedIn() && MC.S.running, 40000);
    t('Android: after an app restart still signed in (from the Keystore)', await v1.evaluate(() => !MC.core.keyReady() && MC.stealth.state() === 'decoy'));
    await sleep(2200); await v1.evaluate(() => BS.ui.closeAll()); await sleep(300);
    const vtok = await v1.evaluate(() => MC.api.token);
    const pushRows = () => sql((d) => d.prepare("SELECT COUNT(*) c FROM fcm_tokens WHERE token='mock-fcm-address-0123456789abcdef'").get().c);
    await wf(v1, () => true); await sleep(600);
    const rowsBefore = pushRows();
    await logOut(v1);
    vt = await v1.evaluate(() => ({ forgot: sessionStorage.getItem('zz-forgot'), ks: localStorage.getItem('zz-mock-keystore'), si: BS.sync.signedIn() }));
    t('Android Log out: keystore emptied, phone told to drop its alert address', vt.forgot === '1' && !vt.ks && !vt.si, vt);
    t('Android Log out: session revoked and alert address removed on the server', rowsBefore === 1 && pushRows() === 0 && (await authOf(vtok)).error === 'auth', { rowsBefore, after: pushRows() });
    await V.ctx.close();

    // ---------- new accounts closed (what production runs): a normal game message, never an error ----------
    const gone = new Promise((r) => srv.once('exit', r)); srv.kill(); await gone;
    srv = startApi({ SIGNUP_ENABLED: 'false' });
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${API_PORT}/health`)).ok) break; } catch (e) { /* not up yet */ } await sleep(500); }
    const N = await phone('N'); const n = N.p; await n.evaluateOnNewDocument(MOCK);
    await boot(n);
    const invite = () => n.evaluate(() => { const d = [...document.querySelectorAll('.g-dim.on')]; return { n: d.length, text: d.map((x) => x.innerText).join(' | '), err: d.map((x) => [...x.querySelectorAll('.g-err')].map((e) => e.textContent).join('')).join(''), ok: !!document.querySelector('.g-dim.on [data-act=invite-ok]'), guest: !BS.sync.signedIn() }; });
    const MSG = 'Cloud sync is invite-only right now. Keep playing as guest!';
    await n.evaluate(() => BS.ui.openSignIn()); await n.waitForSelector('#f-user', { visible: true }); await sleep(350);
    await click(n, '[data-act=signin-switch]'); await wf(n, () => !!document.querySelector('.g-dim.on [data-act=invite-ok]'), 15000).catch(() => {}); await sleep(300);
    let v = await invite();
    t('sign-up closed: "Create an account" shows the invite-only message, no error', v.n === 1 && v.ok && v.text.includes(MSG) && v.err === '' && v.guest, v);
    await n.screenshot({ path: path.join(OUT, 'n-invite.png') });
    await click(n, '[data-act=invite-ok]'); await sleep(350);
    t('OK returns to the game as a guest', await n.evaluate(() => !document.querySelector('.g-dim') && BS.ui.screen() === 'home' && !BS.sync.signedIn()));
    // the same message if only the final submit finds out
    await n.evaluate(() => { const real = MC.api.call; let first = true; MC.api.call = function (a) { if (a === 'config' && first) { first = false; return Promise.reject(new Error('offline')); } return real.apply(this, arguments); }; });
    await n.evaluate(() => BS.ui.openSignIn()); await n.waitForSelector('#f-user', { visible: true }); await sleep(350);
    await click(n, '[data-act=signin-switch]'); await sleep(450);
    await n.type('#f-user', 'newbie'); await n.type('#f-name', 'New'); await n.type('#f-pass', 'secret-pass-9'); await click(n, '[data-act=signin-go]');
    await wf(n, () => !!document.querySelector('.g-dim.on [data-act=invite-ok]'), 30000).catch(() => {}); await sleep(300);
    v = await invite();
    t('sign-up closed: submitting the form shows the same message, no error', v.n === 1 && v.ok && v.text.includes(MSG) && v.err === '' && v.guest, v);
    await click(n, '[data-act=invite-ok]'); await sleep(350);
    await redeem(n, CODE); await n.waitForSelector('.g-dim.on #f-user', { visible: true, timeout: 8000 }); await sleep(350);
    await n.type('#f-user', 'bsa'); await n.type('#f-pass', 'secret-pass-1'); await click(n, '[data-act=signin-go]'); await chat(n);
    t('sign-up closed: an existing account still signs in and the code still opens the chat', (await state(n)) === 'chat', await errText(n));
  } catch (e) { fail++; console.log('  FAIL test crashed:', e.message); }
  console.log(errs.length ? '\nconsole/page errors:\n' + [...new Set(errs)].join('\n') : '\nno console/page errors');
  if (errs.length) fail++;
  console.log(`\n${pass} passed, ${fail} failed   (screenshots: ${OUT})`);
  await browser.close().catch(() => {}); srv.kill(); web.close();
  process.exit(fail ? 1 : 0);
})();
