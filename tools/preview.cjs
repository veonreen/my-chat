/* Local preview of the app in docs/ with a throwaway local server. Only this computer can open it (127.0.0.1).
 * It never talks to the live server. Test accounts and a made-up test code only.
 * Usage: node tools/preview.cjs     then open http://localhost:8130     Stop with Ctrl+C. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const API_PORT = 3990, WEB_PORT = 8130;

if (process.env.PREVIEW_LOCAL_ONLY && require.main !== module) {
  // loaded in front of server.js: it normally listens on every network card, in preview it must stay on this computer
  const net = require('net'), listen = net.Server.prototype.listen;
  net.Server.prototype.listen = function (...a) { if (a[1] === '0.0.0.0') a[1] = '127.0.0.1'; return listen.apply(this, a); };
} else {
  const data = path.join(os.tmpdir(), 'brainskillz-preview-data');
  fs.mkdirSync(data, { recursive: true });
  const origins = `http://localhost:${WEB_PORT},http://127.0.0.1:${WEB_PORT}`;
  const api = spawn(process.execPath, ['-r', __filename, 'server.js'], { cwd: path.join(ROOT, 'server'), env: { ...process.env, PREVIEW_LOCAL_ONLY: '1', PORT: String(API_PORT), DATA_DIR: data, ALLOWED_ORIGINS: origins }, stdio: ['ignore', 'inherit', 'inherit'] });
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
  const web = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    s.setHeader('Cache-Control', 'no-store');
    if (p === '/js/config.js') { s.setHeader('Content-Type', 'text/javascript'); return s.end(`window.MYCHAT_API="http://localhost:${API_PORT}";window.MYCHAT_VERSION="7.1.0-preview";`); }
    if (p === '/sw.js') { s.statusCode = 404; return s.end('no service worker in preview'); }
    const f = path.join(ROOT, 'docs', p);
    if (!f.startsWith(path.join(ROOT, 'docs') + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('not found'); }
    s.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s);
  });
  web.listen(WEB_PORT, '127.0.0.1', () => console.log(`\nPreview ready:  http://localhost:${WEB_PORT}\n(throwaway data: ${data})\n`));
  const stop = () => { api.kill(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
  api.on('exit', (c) => { console.log('local server stopped', c); process.exit(c || 0); });
}
