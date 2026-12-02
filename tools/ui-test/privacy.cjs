/* Galaxy Relax PRIVACY test (web layer of the "no flash of chat" fix)
 * Proves: leaving the app removes the private area in the same task, no frame of chat follows, and the app shell is told to
 * uncover only after the sky is drawn. (Original header:) v5 UI test (headless Chrome, two phones, a real local server).
 * Needs: puppeteer-core + Chrome. Usage:
 *   TEST_NODE_MODULES=<folder with puppeteer-core> CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/ui-test/ui5.cjs
 * Starts server/server.js on a temp data folder and serves docs/ itself; nothing here touches the real server. */
const { spawn } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
const ROOT = path.join(__dirname, '..', '..');
const API_PORT = 3982, WEB_PORT = 8092, CODE = 'TestCode#2026';
const OUT = process.env.SHOTS || path.join(os.tmpdir(), 'priv-shots');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 240)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

(async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-ui5-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(ROOT, 'server'), env: { ...process.env, PORT: API_PORT, DATA_DIR: data, RING_COOLDOWN_MS: '1500', ALLOWED_ORIGINS: `http://127.0.0.1:${WEB_PORT}` }, stdio: ['ignore', 'inherit', 'inherit'] });
  const web = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    if (p === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end(`window.MYCHAT_API="http://127.0.0.1:${API_PORT}";window.MYCHAT_VERSION="6.2.0";`); }
    const f = path.join(ROOT, 'docs', p);
    if (!f.startsWith(path.join(ROOT, 'docs')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('nf'); }
    s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); s.setHeader('Service-Worker-Allowed', '/'); fs.createReadStream(f).pipe(s);
  }).listen(WEB_PORT);
  await sleep(4500);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  async function phone(name) {
    const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
    await p.emulate({ viewport: MOBILE, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36' });
    await p.evaluateOnNewDocument(() => { document.hasFocus = () => true; window.__ev = []; ['touchstart','touchmove','touchend','touchcancel','contextmenu','pointercancel','pointerdown','pointerup','blur','visibilitychange'].forEach((n) => window.addEventListener(n, (e) => window.__ev.push(Math.round(performance.now()) + ':' + n + (e.touches ? '[' + e.touches.length + ',' + (e.target.tagName || '') + '.' + (e.target.className || '') + ']' : '')), true)); });
    p.on('pageerror', (e) => errs.push(name + ' pageerror: ' + e.message));
    p.on('console', (m) => { const x = m.text(); if (m.type() === 'error' && !/favicon|Failed to load resource|WebGL|GPU stall|swiftshader/i.test(x)) errs.push(name + ' console: ' + x.slice(0, 200)); });
    p.on('dialog', (d) => d.dismiss());
    return { ctx, p };
  }
  const wf = (p, fn, ms = 20000, arg) => p.waitForFunction(fn, { timeout: ms, polling: 100 }, arg);
  const url = `http://127.0.0.1:${WEB_PORT}/index.html`;
  const state = (p) => p.evaluate(() => window.MC && MC.stealth ? MC.stealth.state() : 'none');
  async function signup(p, user, name) {
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    await wf(p, () => !document.getElementById('auth').classList.contains('hidden'));
    await p.click('#tab-signup'); await p.type('#f-user', user); await p.type('#f-name', name); await p.type('#f-pass', 'secret-pass-1');
    await p.click('#auth-submit');
    await wf(p, () => MC.stealth && MC.stealth.state() === 'decoy', 40000);
  }
  async function unlock(p) { await p.click('#dc-input'); await p.type('#dc-input', CODE, { delay: 15 }); await wf(p, () => MC.stealth.state() === 'chat', 40000); }

  // Mock of the Android shell: the page reports "the sky is drawn" through GalaxyRing.coverOff. We record what was on screen
  // at that moment: it must NEVER be called while chat messages are painted.
  const MOCK = () => { window.__cov = []; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { GalaxyRing: {
    coverOff: (a) => { window.__cov.push({ t: Math.round(performance.now()), chatRows: document.querySelectorAll('#msgs .row, #app .bubble').length, hasApp: !!document.getElementById('app'), st: window.MC && MC.stealth ? MC.stealth.state() : 'none', theme: a && a.theme }); return Promise.resolve(); },
    getToken: () => Promise.reject(new Error('no firebase in test')), addListener: () => {} } } }; };
  try {
    const A = await phone('A'); const a = A.p;
    await a.evaluateOnNewDocument(MOCK);
    await signup(a, 'priv1', 'Pat');
    // cold start: on the login/sky screen the cover is lifted by itself soon after load
    await wf(a, () => window.__cov.length > 0, 8000).catch(() => {});
    t('cold start: the page asks the shell to remove the cover once the sky/login is drawn', await a.evaluate(() => window.__cov.length > 0 && window.__cov.every((c) => c.chatRows === 0)));
    await wf(a, () => { const s = MC.stealth.sky(); return s && s.ready(); }, 60000).catch(() => {});
    await unlock(a); await sleep(1200);
    await wf(a, () => MC.S.current || MC.S.users.size >= 1, 10000).catch(() => {});
    await a.evaluate(async () => { MC.S.settings.sound = false; });
    // put a recognisable message on screen (a note to self is not possible: use the local message list directly)
    const shown = async () => a.evaluate(() => ({ app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length, state: MC.stealth.state() }));
    const base = await shown(); t('chat is open (the private area exists)', base.app && base.state === 'chat', base);

    // every way of leaving: the private area must be gone in the SAME task as the event (no async gap), and in every frame after
    const ways = {
      'visibilitychange (hidden)': () => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); },
      'pagehide': () => window.dispatchEvent(new Event('pagehide')),
      'blur (window loses focus)': () => window.dispatchEvent(new Event('blur')),
      'freeze (page frozen by the browser)': () => window.dispatchEvent(new Event('freeze')),
      'shell hook __gxAway (app paused / screen off)': () => window.__gxAway(),
      'shell hook __gxBack (app resumed while chat was open)': () => window.__gxBack(),
    };
    const shots = [];
    for (const [name, fire] of Object.entries(ways)) {
      await a.evaluate(() => { try { delete document.hidden; delete document.visibilityState; } catch (e) { /* ignore */ } });
      if ((await shown()).state !== 'chat') { await a.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await a.click('#dc-input'); await a.type('#dc-input', CODE, { delay: 10 }); await wf(a, () => MC.stealth.state() === 'chat', 40000); await sleep(900); }
      const chatShot = (await a.screenshot()).toString('base64');
      const r = await a.evaluate((src) => new Promise((res) => {
        window.__cov.length = 0;
        const before = { app: !!document.getElementById('app'), st: MC.stealth.state() };
        (new Function('return (' + src + ')'))()();
        const sync = { app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length, st: MC.stealth.state(), decoy: !document.getElementById('decoy').classList.contains('hidden') };
        const frames = [];
        const f = (n) => { frames.push({ app: !!document.getElementById('app'), rows: document.querySelectorAll('#app .bubble, #msgs .row').length }); if (n < 12) requestAnimationFrame(() => f(n + 1)); else res({ before, sync, frames, cov: window.__cov.slice() }); };
        requestAnimationFrame(() => f(0));
      }), fire.toString());
      t(name + ': same task: private area gone, sky is the state', r.before.app && !r.sync.app && r.sync.rows === 0 && r.sync.st === 'decoy', r);
      t(name + ': none of the next 12 frames has any chat painted', r.frames.every((x) => !x.app && x.rows === 0), r.frames);
      t(name + ': the shell is told "uncover" only after the chat is gone', r.cov.length >= 1 && r.cov.every((c) => c.chatRows === 0 && !c.hasApp && c.st === 'decoy'), r.cov);
      const skyShot = (await a.screenshot()).toString('base64');
      t(name + ': the screen no longer looks like the chat', skyShot !== chatShot);
      shots.push([name, skyShot]);
    }
    fs.writeFileSync(path.join(OUT, 'priv-sky-after-leave.png'), Buffer.from(shots[0][1], 'base64'));

    // resume sequence like the app shell does it: onPause -> __gxAway, onResume -> __gxBack; a held file picker keeps the chat
    await a.evaluate(() => { try { delete document.hidden; delete document.visibilityState; } catch (e) { /* ignore */ } });
    await a.click('#dc-input'); await a.type('#dc-input', CODE, { delay: 10 }); await wf(a, () => MC.stealth.state() === 'chat', 40000); await sleep(900);
    const res = await a.evaluate(() => new Promise((r) => { window.__cov.length = 0; MC.stealth.hold(5000); window.__gxAway(); const kept = MC.stealth.state(); window.__gxBack(); setTimeout(() => { r({ kept, now: MC.stealth.state(), cov: window.__cov.slice() }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); MC.stealth.release(); }, 400); }));
    t('a file picker / mic prompt (hold) keeps the chat open, still hidden from the switcher', res.kept === 'chat' && res.now === 'chat', res);
    await sleep(300);
    t('the picker is closed while the app is away: releasing the hold locks the chat at once', (await state(a)) === 'decoy');
    // the theme colour for the native cover is passed along
    t('the shell receives the theme colour (light/dark) for its cover', await a.evaluate(async () => { try { delete document.hidden; delete document.visibilityState; } catch (e) { /* ignore */ } window.__cov.length = 0; window.__gxBack(); for (let k = 0; k < 40 && !window.__cov.length; k++) await new Promise((r) => setTimeout(r, 100)); return window.__cov.length > 0 && /^(light|dark)$/.test(window.__cov[window.__cov.length - 1].theme); }));
    // the app always comes back on the sky after a reload (cold start)
    await a.reload({ waitUntil: 'domcontentloaded' });
    await wf(a, () => MC.stealth && MC.stealth.state() === 'decoy', 30000);
    t('cold start: the app opens on the sky and the chat is not in the page', await a.evaluate(() => !document.getElementById('app') && !MC.core.keyReady()));
  } catch (e) { fail++; console.log('  FAIL test crashed:', e.message); }
  console.log(errs.length ? '\nconsole/page errors:\n' + [...new Set(errs)].join('\n') : '\nno console/page errors');
  if (errs.length) fail++;
  console.log(`\n${pass} passed, ${fail} failed   (screenshots: ${OUT})`);
  await browser.close().catch(() => {}); srv.kill(); web.close();
  process.exit(fail ? 1 : 0);
})();
