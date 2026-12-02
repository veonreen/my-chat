/* Renders Kiko into every icon BrainSkillz needs (web icons + Android launcher + the alert-screen picture).
 * Usage: TEST_NODE_MODULES=<dir with puppeteer-core> node tools/make-icons.cjs */
const fs = require('fs'), path = require('path');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
const ROOT = path.join(__dirname, '..'), WEB = path.join(ROOT, 'docs', 'icons'), RES = path.join(ROOT, 'native', 'android', 'app', 'src', 'main', 'res');
const src = fs.readFileSync(path.join(ROOT, 'docs', 'js', 'game', 'kiko.js'), 'utf8');
const m = src.match(/const svg = \[([\s\S]*?)\]\.join\(''\);/);
const FUR = '#E88A4C', FUR_D = '#CF6E3A', CREAM = '#FFF4E4', INK = '#1C1E3A', BLUSH = '#E8806F';
const parts = eval('[' + m[1] + ']').join('');
const kikoSvg = (vb, extra) => parts.replace('viewBox="0 0 240 240"', 'viewBox="' + vb + '"').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('</svg>', '<style>.k-happy,.k-open,.k-shadow{display:none}' + (extra ? '.k-tail,.k-bodyg{display:none}' : '') + '</style></svg>').replace('<ellipse class="k-shadow"', '<ellipse class="k-shadow" style="display:none"');
const PAPER = '#F6F2EA';
const HEAD = '40 4 160 160';           // face only (icons)
const FULL = '20 8 210 224';           // whole fox (alert screen)

const page = (inner, size, bg, radius) => `<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;background:${bg || 'transparent'};border-radius:${radius || 0};display:flex;align-items:center;justify-content:center;overflow:hidden">${inner}</div></body></html>`;
const head = (size, pad) => `<div style="width:${size * (1 - pad * 2)}px;height:${size * (1 - pad * 2)}px">${kikoSvg(HEAD, true).replace('width="100%" height="100%"', 'width="100%" height="100%"')}</div>`;
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  async function out(file, html, size) {
    await p.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await p.setContent(html); await p.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  // web
  await out(path.join(WEB, 'icon-192.png'), page(head(192, 0.1), 192, PAPER, '22%'), 192);
  await out(path.join(WEB, 'icon-512.png'), page(head(512, 0.1), 512, PAPER, '22%'), 512);
  await out(path.join(WEB, 'maskable-512.png'), page(head(512, 0.2), 512, PAPER), 512);
  await out(path.join(WEB, 'apple-touch-icon.png'), page(head(180, 0.12), 180, PAPER), 180);
  await out(path.join(WEB, 'favicon-32.png'), page(head(32, 0.04), 32, PAPER, '22%'), 32);
  fs.writeFileSync(path.join(WEB, 'logo.svg'), kikoSvg(HEAD, true).replace('width="100%" height="100%"', 'width="512" height="512"'));
  // android launcher
  const D = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [k, f] of Object.entries(D)) {
    const dir = path.join(RES, 'mipmap-' + k), s = Math.round(48 * f), fg = Math.round(108 * f);
    await out(path.join(dir, 'ic_launcher.png'), page(head(s, 0.1), s, PAPER, '22%'), s);
    await out(path.join(dir, 'ic_launcher_round.png'), page(head(s, 0.12), s, PAPER, '50%'), s);
    await out(path.join(dir, 'ic_launcher_foreground.png'), page(`<div style="width:${fg * 0.56}px;height:${fg * 0.56}px">${kikoSvg(HEAD, true)}</div>`, fg), fg);
  }
  fs.writeFileSync(path.join(RES, 'values', 'ic_launcher_background.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#F6F2EA</color>\n    <color name="splash_bg">#F6F2EA</color>\n</resources>\n');
  // alert-screen picture (whole fox, transparent)
  await out(path.join(RES, 'drawable-nodpi', 'kiko_alert.png'), page(`<div style="width:640px;height:640px">${kikoSvg(FULL)}</div>`, 640), 640);
  await b.close();
  console.log('icons done');
})().catch((e) => { console.error(e); process.exit(1); });
