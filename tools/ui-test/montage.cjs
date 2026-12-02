/* node montage.cjs out.png in1.png in2.png ...  -> side-by-side contact sheet (each scaled to height 700) */
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(process.env.TEST_NODE_MODULES || '', 'puppeteer-core'));
(async () => {
  const [out, ...ins] = process.argv.slice(2);
  const imgs = ins.map((f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); const H = +(process.env.H || 640);
  await p.setViewport({ width: 100, height: H });
  await p.setContent('<body style="margin:0;background:#888;display:flex;gap:8px;align-items:flex-start">' + imgs.map((s) => '<img style="height:' + H + 'px" src="' + s + '">').join('') + '</body>');
  await new Promise((r) => setTimeout(r, 300));
  const w = await p.evaluate(() => document.body.scrollWidth); await p.setViewport({ width: w, height: H });
  await p.screenshot({ path: out }); await b.close();
})();
