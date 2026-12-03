/* BrainSkillz v7.1 UI test (headless Chrome, phone-sized, a real local server on a temp folder). Test code only; the real code is never in this file.
 * Covers: game first, hidden chat only after Settings > Redeem, redeem signed in AND as a guest, phone-keyboard habits, wrong code,
 * chat works (send/receive/ticks), PRIVACY (every way of leaving removes the chat in the same task), back button,
 * challenge alert overlay (Play/Later, no call words), 1v1 end to end, a bot-played level, no console errors.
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
    if (p === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end(`window.MYCHAT_API="http://127.0.0.1:${API_PORT}";window.MYCHAT_VERSION="7.1.0";`); }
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
    // device back button inside the open chat closes the conversation, it does not drop to the game
    await a.evaluate(() => history.back()); await sleep(600);
    t('back button in the chat: leaves the conversation, stays in the private area', (await state(a)) === 'chat' && await a.evaluate(() => !MC.S.current), await a.evaluate(() => ({ st: MC.stealth.state(), cur: !!MC.S.current })));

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
        const sync = { app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length, st: MC.stealth.state(), game: !document.getElementById('game').classList.contains('hidden') };
        const frames = []; const f = (n) => { frames.push({ app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length }); if (n < 12) requestAnimationFrame(() => f(n + 1)); else res({ before, sync, frames }); };
        requestAnimationFrame(() => f(0));
      }), fire.toString());
      t(name + ': same task: chat gone, game is the state', r.before.app && !r.sync.app && r.sync.rows === 0 && r.sync.st === 'decoy' && r.sync.game, r);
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

    // ---------- device back button in the game ----------
    await wf(a, () => !document.getElementById('bs-splash'), 20000);
    await click(a, '[data-act=settings]'); await sleep(300); await a.evaluate(() => history.back()); await sleep(450);
    t('back button closes a dialog first', await a.evaluate(() => !document.querySelector('.g-dim') && BS.ui.screen() === 'home' && MC.stealth.state() === 'decoy'));
    await a.evaluate(() => BS.ui.show('levels', 1)); await sleep(300); await a.evaluate(() => history.back()); await sleep(450);
    t('back button on the level list goes home', await a.evaluate(() => BS.ui.screen() === 'home'), await a.evaluate(() => BS.ui.screen()));
    await a.evaluate(() => { BS.store.set((s) => { s.intro = { fail: 1, stars: 1 }; }); BS.play.startLevel(1); return true; }); await sleep(500);
    await click(a, '.g-card-screen'); await sleep(600); await a.evaluate(() => history.back()); await sleep(450);
    t('back button during a level pauses it', await a.evaluate(() => /Game Paused/.test(document.getElementById('game').innerText)));
    await click(a, '[data-act=leave]'); await sleep(450);
    t('Main menu in the pause box leaves the level', await a.evaluate(() => !BS.play.active()));

    // ---------- challenge alert (wake-up) ----------
    await wf(a, () => BS.sync.signedIn() && MC.S.running, 40000).catch(() => {});
    await b.evaluate(() => MC.stealth.hide('away')).catch(() => {});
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

    // ---------- new accounts closed (what production runs): a normal game message, never an error ----------
    await A.ctx.close(); await B.ctx.close();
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
