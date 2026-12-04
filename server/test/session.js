// v7.2: one sign-in per phone. No midnight end; the session lives on through restarts and can still be revoked. Run: node test/session.js
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const Database = require('better-sqlite3');
const { io } = require('socket.io-client');
const PORT = 3994, URL = `http://127.0.0.1:${PORT}`, ORIGIN = 'https://veonreen.github.io';
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-sess-'));
let pass = 0, fail = 0, srv = null;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 200)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (c) => c.repeat(64);
const post = async (b) => (await (await fetch(URL + '/api', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify(b) })).json());
const DAY = 86400000, YEAR = 365 * DAY;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
async function start() {
  if (srv) { const gone = new Promise((r) => srv.once('exit', r)); srv.kill(); await gone; }
  srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATA_DIR: data }, stdio: ['ignore', 'inherit', 'inherit'] });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(URL + '/health')).ok) return; } catch (e) { /* not up yet */ } await sleep(500); }
  throw new Error('server did not start');
}
const db = (fn) => { const d = new Database(path.join(data, 'mychat.db')); try { return fn(d); } finally { d.close(); } };
const expiresOf = (tok) => db((d) => (d.prepare('SELECT expires FROM sessions WHERE tokenHash=?').get(sha(tok)) || {}).expires);
const setExpires = (tok, v) => db((d) => d.prepare('UPDATE sessions SET expires=? WHERE tokenHash=?').run(v, sha(tok)));
const users = (tok) => post({ action: 'users', token: tok });
const sock = (token) => new Promise((res) => {
  const s = io(URL, { auth: { token }, transports: ['websocket'], extraHeaders: { Origin: ORIGIN }, reconnection: false });
  s.on('connect', () => res(s)); s.on('connect_error', () => res(null));
});

(async () => {
  await start();
  const A = await post({ action: 'signup', username: 'alice', password: hex('a') });
  t('signup gives a long-lived session (years, not until midnight)', A.ok && A.exp - Date.now() > 9 * YEAR, A);
  const L = await post({ action: 'login', username: 'alice', password: hex('a') });
  t('login gives the same kind of session', L.ok && L.exp - Date.now() > 9 * YEAR && L.token !== A.token, L);
  t('only a hash of the token is stored', db((d) => d.prepare('SELECT COUNT(*) c FROM sessions WHERE tokenHash=?').get(L.token).c) === 0 && expiresOf(L.token) === L.exp);

  // survives a server restart
  await start();
  t('after a server restart the same token still works', (await users(L.token)).ok);

  // sliding: using it pushes the end ahead again
  setExpires(L.token, Date.now() + 5 * YEAR);
  await users(L.token);
  t('using the app pushes the end of the session ahead', expiresOf(L.token) - Date.now() > 9 * YEAR, expiresOf(L.token) - Date.now());

  // upgrade: a login made by 7.1 (ends at the next midnight) is kept, one that had already ended is not revived
  const OLD = await post({ action: 'login', username: 'alice', password: hex('a') });
  const DEAD = await post({ action: 'login', username: 'alice', password: hex('a') });
  setExpires(OLD.token, Date.now() + 3600000); setExpires(DEAD.token, Date.now() - 1000);
  await start();
  t('upgrade: a still-valid midnight session becomes long-lived', expiresOf(OLD.token) - Date.now() > 9 * YEAR, expiresOf(OLD.token));
  t('upgrade: an already ended session stays ended', (await users(DEAD.token)).error === 'auth');

  // revocation
  const s = await sock(OLD.token);
  t('the socket accepts the session', !!s);
  const out = await post({ action: 'logout', token: OLD.token });
  t('log out removes the session on the server', out.ok && expiresOf(OLD.token) === undefined && (await users(OLD.token)).error === 'auth', out);
  t('...and the socket cannot be opened with it any more', (await sock(OLD.token)) === null);
  if (s) s.close();
  t('the other sessions are untouched', (await users(A.token)).ok && (await users(L.token)).ok);
  const cp = await post({ action: 'chpw', token: A.token, oldPassword: hex('a'), newPassword: hex('c') });
  t('a password change still revokes every other device', cp.ok && (await users(L.token)).error === 'auth' && (await users(A.token)).ok, cp);

  // many sign-ins elsewhere never push out the phone that is in daily use
  const phone = await post({ action: 'login', username: 'alice', password: hex('c') });
  const extra = [];
  for (let i = 0; i < 12; i++) {
    extra.push(await post({ action: 'login', username: 'alice', password: hex('c') }));
    setExpires(extra[i].token, Date.now() + 5 * YEAR);                                    // sign-ins that were not used since
    await users(phone.token);
  }
  const left = db((d) => d.prepare('SELECT COUNT(*) c FROM sessions').get().c);
  t('at most 5 sessions per person are kept', left <= 5, left);
  t('the phone in use stays signed in', (await users(phone.token)).ok);
  t('the longest unused sign-in is the one dropped', (await users(extra[0].token)).error === 'auth');

  srv.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); if (srv) srv.kill(); process.exit(2); });
