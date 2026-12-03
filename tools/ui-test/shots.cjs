/* BrainSkillz screenshots (headless Chrome). Usage:
 *   TEST_NODE_MODULES=<dir with puppeteer-core> OUT=design/shots TAG=a node tools/ui-test/shots.cjs [scenes...]
 * Serves docs/ itself. Scenes are defined below; each is shot in light + dark, mobile + desktop. */
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
const ROOT = path.join(__dirname, '..', '..'), OUT = process.env.OUT || path.join(ROOT, 'design', 'shots'), TAG = process.env.TAG || 'x';
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8123;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SCENES = {
  home: async (p) => { await p.evaluate(() => BS.ui.show('home')); },
  homeProgress: async (p) => { await p.evaluate(() => { BS.store.set((s) => { s.stars = { 1: 5, 2: 4, 3: 3, 4: 3, 5: 2 }; s.best = { 1: 98, 2: 88, 3: 72, 4: 74, 5: 55 }; s.clears = 5; s.xp = 60; s.brains = 9; s.dailyDone[BS.engine.dayKey()] = 1; s.streak = { n: 4, last: BS.engine.dayKey(), best: 6, freezes: 0 }; for (let i = 1; i < 4; i++) s.dailyDone[BS.engine.dayKey(Date.now() - i * 86400000)] = 3; }); BS.ui.show('home'); }); },
  map: async (p) => { await p.evaluate(() => BS.ui.show('map')); await sleep(500); },
  versus: async (p) => { await p.evaluate(() => BS.ui.show('versus')); },
  me: async (p) => { await p.evaluate(() => BS.ui.show('me')); },
  settings: async (p) => { await p.evaluate(() => { BS.ui.show('me'); BS.ui.openSettings(); }); await sleep(600); },
  about: async (p) => { await p.evaluate(() => { BS.ui.show('me'); BS.ui.openAbout(); }); await sleep(600); },
  signin: async (p) => { await p.evaluate(() => { BS.ui.show('me'); BS.ui.openSignIn(); }); await sleep(700); },
  redeem: async (p) => { await p.evaluate(() => { BS.ui.show('me'); BS.ui.openRedeem(); }); await sleep(700); },
};
for (const g of ['tap', 'odd', 'memory', 'match', 'shade', 'truefalse', 'reflex', 'balance', 'picture', 'maze']) {
  SCENES['game-' + g] = async (p) => {
    const ok = await p.evaluate((g) => !!BS.games[g], g); if (!ok) throw new Error('skip');
    await p.evaluate((g) => { BS.autoBot = null; BS.manualClock = true; const idx = BS.engine.available().indexOf(g); const lv = BS.engine.ORDER.indexOf(g); let n = 1; for (let i = 1; i <= 100; i++) if (BS.engine.levelInfo(i).game === g) { n = i; break; } BS.play.startLevel(n, null); }, g);
    await sleep(500); await p.click('[data-act=start]'); await sleep(900);
  };
}
SCENES.kiko = async (p) => { await p.evaluate(() => { const l = BS.ui.layer(); l.style.pointerEvents='auto'; const w = BS.h('div', { style: { position: 'absolute', inset: 0, background: 'var(--paper)', display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '24px', alignItems: 'center', justifyContent: 'center', zIndex: 50 } }, BS.kiko(300, 'idle'), BS.kiko(300, 'cheer'), BS.h('div',{html:BS.icNames.map(n=>'<span style="margin:8px;display:inline-block">'+BS.ic(n,32)+'</span>').join(''), style:{width:'100%',color:'var(--ink)'}})); l.append(w); }); };
SCENES.intro = async (p) => { await p.evaluate(() => { BS.play.startLevel(3, null); }); await sleep(700); };
SCENES.results = async (p) => { await p.evaluate(() => { BS.test.runLevel(1, { speed: 0, keep: true }); }); await sleep(900); await p.evaluate(() => { document.querySelector('.starrow') }); await sleep(3200); };
SCENES.results4 = async (p) => { await p.evaluate(() => { BS.store.set((s) => { s.xp = 30; }); BS.test.runLevel(1, { speed: 0, keep: true }); }); await sleep(5000); };

(async () => {
  const web = http.createServer((q, s) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
    if (u === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end('window.MYCHAT_API="http://127.0.0.1:1";window.MYCHAT_VERSION="7.0.0";'); }
    const f = path.join(ROOT, 'docs', u);
    if (!f.startsWith(path.join(ROOT, 'docs')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('nf'); }
    s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s);
  }).listen(PORT);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
  const sizes = process.env.SIZES ? process.env.SIZES.split(',') : ['m', 'd'];
  const themes = process.env.THEMES ? process.env.THEMES.split(',') : ['light', 'dark'];
  for (const sz of sizes) for (const theme of themes) {
    const page = await browser.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
    await page.setViewport(sz === 'm' ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1280, height: 800, deviceScaleFactor: 1 });
    await page.evaluateOnNewDocument((t) => { localStorage.setItem('mychat.settings', JSON.stringify({ theme: t })); }, theme);
    for (const name of want) {
      if (!SCENES[name]) continue;
      await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'load' });
      await page.waitForFunction('window.__bsBooted === true', { timeout: 8000 }); await sleep(700);
      try { await SCENES[name](page); } catch (e) { if (e.message !== 'skip') console.log('scene', name, e.message); continue; }
      await sleep(250);
      await page.screenshot({ path: path.join(OUT, TAG + '-' + name + '-' + sz + '-' + theme + '.png') });
    }
    if (errs.length) console.log(sz, theme, 'ERRORS', [...new Set(errs)].slice(0, 6));
    await page.close();
  }
  await browser.close(); web.close();
})();
