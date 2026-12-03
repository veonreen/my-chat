/* BrainSkillz bot: plays every level to completion with each mini-game's own solver (real DOM events).
 *   TEST_NODE_MODULES=<dir> LEVELS=1-100 PAR=4 node tools/ui-test/bot.cjs
 * Exit code 1 if any level could not be cleared or the page raised errors. */
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
const ROOT = path.join(__dirname, '..', '..'), PORT = 8124;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const [a, b] = (process.env.LEVELS || '1-100').split('-').map(Number), PAR = +(process.env.PAR || 4);
(async () => {
  const web = http.createServer((q, s) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
    if (u === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end('window.MYCHAT_API="http://127.0.0.1:1";window.MYCHAT_VERSION="7.1.0";'); }
    const f = path.join(ROOT, 'docs', u);
    if (!f.startsWith(path.join(ROOT, 'docs')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('nf'); }
    s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s);
  }).listen(PORT);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const levels = []; for (let n = a; n <= b; n++) levels.push(n);
  const results = [], errs = new Set();
  async function worker() {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => errs.add('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.add('console ' + m.text()); });
    await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'load' }); await page.waitForFunction('window.__bsBooted === true', { polling: 100 });
    await page.evaluate(() => { BS.store.set((s) => { s.settings.sfx = false; s.settings.music = false; s.settings.haptics = false; }); });
    while (levels.length) {
      const n = levels.shift();
      const t0 = Date.now();
      let r = null; try { r = await page.evaluate((n) => BS.test.runLevel(n, { speed: 0 }), n); } catch (e) { r = { err: e.message }; }
      const game = await page.evaluate((n) => BS.engine.levelInfo(n).game, n);
      results.push(Object.assign({ n, game, ms: Date.now() - t0 }, r || { fail: 'timeout' }));
      if (!r || !r.ok) { await page.reload({ waitUntil: 'load' }); await page.waitForFunction('window.__bsBooted === true', { polling: 100 }); }
    }
    await page.close();
  }
  await Promise.all(Array.from({ length: PAR }, worker));
  results.sort((x, y) => x.n - y.n);
  const bad = results.filter((r) => !r.ok);
  const per = {}; results.forEach((r) => { (per[r.game] = per[r.game] || { n: 0, ok: 0, stars: 0 }); per[r.game].n++; if (r.ok) per[r.game].ok++; per[r.game].stars += r.stars || 0; });
  console.log('levels', results.length, 'cleared', results.length - bad.length, 'failed', bad.length);
  Object.entries(per).forEach(([g, v]) => console.log('  ', g.padEnd(10), v.ok + '/' + v.n, 'avg stars', (v.stars / v.n).toFixed(1)));
  bad.slice(0, 20).forEach((r) => console.log('  FAIL', JSON.stringify(r)));
  if (errs.size) console.log('ERRORS', [...errs].slice(0, 8));
  await browser.close(); web.close();
  process.exit(bad.length || errs.size ? 1 : 0);
})();
