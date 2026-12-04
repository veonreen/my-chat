/* BrainSkillz "back to the game": every level can be entered in the middle (play.js startMidway), looks under way, can still be
 * finished with the game's own solver, and writes NOTHING.
 *   TEST_NODE_MODULES=<dir> LEVELS=1-100 node tools/ui-test/midway.cjs      (SHOTS=<dir> keeps one picture per mini-game) */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
const ROOT = path.join(__dirname, '..', '..'), PORT = 8126;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const [a, b] = (process.env.LEVELS || '1-100').split('-').map(Number);
const OUT = process.env.SHOTS || path.join(os.tmpdir(), 'bs-midway-shots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const web = http.createServer((q, s) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
    if (u === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end('window.MYCHAT_API="http://127.0.0.1:1";window.MYCHAT_VERSION="7.2.0";'); }
    const f = path.join(ROOT, 'docs', u);
    if (!f.startsWith(path.join(ROOT, 'docs')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('nf'); }
    s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s);
  }).listen(PORT);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = new Set();
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => errs.add('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.add('console ' + m.text()); });
  async function load() {
    await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'load' }); await page.waitForFunction('window.__bsBooted === true && !document.getElementById("bs-splash")', { polling: 100 });
    await page.evaluate(() => { BS.store.set((s) => { s.settings.sfx = false; s.settings.music = false; s.settings.haptics = false; s.stars[1] = 3; s.stars[2] = 4; s.brains = 9; }); });
  }
  await load();
  const bad = [], shot = new Set(), per = {};
  for (let n = a; n <= b; n++) {
    try {
      // 1) as a person sees it: dropped in, clock running, nothing finishes by itself
      const first = await page.evaluate((n) => {
        window.__before = JSON.stringify(BS.store.get()); BS.play.last = null;
        BS.ui.continueLevel = () => n;
        BS.play.startMidway();
        const p = BS.test.peek();                       // same task as the call: no frame without the game
        return { p, body: !!document.querySelector('.g-play .g-body[data-game]'), card: !!document.querySelector('.g-card-screen'), dim: !!document.querySelector('.g-dim, .g-tut') };
      }, n);
      await sleep(1100);
      const later = await page.evaluate(() => ({ p: BS.test.peek(), fail: !!document.querySelector('[data-screen=fail]'), results: !!document.querySelector('[data-screen=results]'), dim: !!document.querySelector('.g-dim, .g-tut') }));
      const game = first.p && first.p.game;
      if (game && !shot.has(game)) { shot.add(game); await page.screenshot({ path: path.join(OUT, game + '.png') }); }
      const why = [];
      if (!first.p || first.p.kind !== 'cover' || first.p.n !== n) why.push('not a cover session of this level');
      if (!first.body || first.card) why.push('no mini-game on screen at once');
      if (first.p && !(first.p.round >= 1 && first.p.round <= 2 && first.p.started && first.p.time > 0.1 && first.p.time < 0.35)) why.push('not mid-game: ' + JSON.stringify(first.p));
      if (!later.p || later.fail || later.results || first.dim || later.dim) why.push('did not stay in the round: ' + JSON.stringify(later));
      else if (!(later.p.time > first.p.time + 0.0005)) why.push('clock not running');
      // 2) finished by the game's solver from where it was dropped: a normal results screen, nothing saved
      const end = await page.evaluate(async (n) => {
        BS.autoBot = { speed: 0, onFail: (r) => { window.__lost = r.reason || 'timeout'; return 'abort'; } }; window.__lost = ''; BS.play.last = null;
        BS.play.startMidway();
        const t0 = Date.now();
        while (!BS.play.last && !window.__lost && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 30));
        BS.autoBot = null;
        const last = BS.play.last;
        const out = { lost: window.__lost, results: !!document.querySelector('[data-screen=results]'), kind: last && last.session.kind, stars: last && last.res.stars, gain: last && (last.res.newStars + last.res.xpGain + last.res.chest) };
        if (BS.play.leaveResults) BS.play.leaveResults();
        BS.play.reset(); BS.store.flush();
        out.same = JSON.stringify(BS.store.get()) === window.__before;
        return out;
      }, n);
      if (!(end.results && end.kind === 'cover' && !end.lost && end.stars >= 1 && end.gain === 0)) why.push('could not be finished: ' + JSON.stringify(end));
      if (!end.same) why.push('saved progress changed');
      const g = (per[game] = per[game] || { n: 0, ok: 0, shown: 0 }); g.n++; if (!why.length) g.ok++; g.shown = Math.max(g.shown, (first.p && first.p.progress) || 0);
      if (why.length) { bad.push({ n, game, why }); await load(); }
    } catch (e) { bad.push({ n, why: [e.message.slice(0, 200)] }); await load(); }
  }
  console.log('levels', b - a + 1, 'ok', b - a + 1 - bad.length, 'failed', bad.length);
  Object.entries(per).forEach(([g, v]) => console.log('  ', String(g).padEnd(11), v.ok + '/' + v.n, 'progress shown', v.shown.toFixed(2)));
  bad.slice(0, 25).forEach((r) => console.log('  FAIL', JSON.stringify(r).slice(0, 420)));
  if (errs.size) console.log('ERRORS', [...errs].slice(0, 8));
  console.log('pictures:', OUT);
  await browser.close(); web.close();
  process.exit(bad.length || errs.size ? 1 : 0);
})();
