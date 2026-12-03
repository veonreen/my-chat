// v7.1: new accounts can be closed for good (SIGNUP_ENABLED=false); existing accounts keep working. Run: node test/signup.js
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os');
const PORT = 3995, URL = `http://127.0.0.1:${PORT}`, ORIGIN = 'https://veonreen.github.io';
const MSG = 'Cloud sync is invite-only right now. Keep playing as guest!';
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-signup-'));
let pass = 0, fail = 0, srv = null;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 200)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (c) => c.repeat(64);
const post = async (b) => (await (await fetch(URL + '/api', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify(b) })).json());
async function start(extra) {
  if (srv) { const gone = new Promise((r) => srv.once('exit', r)); srv.kill(); await gone; }
  const env = { ...process.env, PORT, DATA_DIR: data };
  delete env.SIGNUP_ENABLED; delete env.MAX_USERS;
  srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...env, ...extra }, stdio: ['ignore', 'inherit', 'inherit'] });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(URL + '/health')).ok) return; } catch (e) { /* not up yet */ } await sleep(500); }
  throw new Error('server did not start');
}

(async () => {
  try {
    await start({ SIGNUP_ENABLED: 'false' });
    let c = await post({ action: 'config' });
    t('closed, empty server: config says full', c.ok && c.full === true && c.users === 0, c);
    const no = await post({ action: 'signup', username: 'alice', password: hex('a') });
    t('closed: signup is refused with the invite-only message', no.error === 'full' && no.msg === MSG && !no.token, no);
    t('closed: no account was created', (await post({ action: 'config' })).users === 0);

    await start({});
    const A = await post({ action: 'signup', username: 'alice', password: hex('a') });
    t('open (local default): signup works', A.ok && !!A.token, A);

    await start({ SIGNUP_ENABLED: 'false' });
    c = await post({ action: 'config' });
    t('closed again with a free seat: config still says full', c.full === true && c.users === 1, c);
    t('closed with a free seat: signup refused', (await post({ action: 'signup', username: 'bob', password: hex('b') })).error === 'full');
    t('closed: an existing username gets the same answer (no name probing)', (await post({ action: 'signup', username: 'alice', password: hex('b') })).error === 'full');
    const L = await post({ action: 'login', username: 'alice', password: hex('a') });
    t('closed: the existing account still signs in', L.ok && !!L.token, L);

    await start({ MAX_USERS: '1' });
    const full = await post({ action: 'signup', username: 'bob', password: hex('b') });
    t('all seats taken: same invite-only message', full.error === 'full' && full.msg === MSG, full);
    t('production compose file keeps signup closed', /^\s*- SIGNUP_ENABLED=false\b/m.test(fs.readFileSync(path.join(__dirname, '..', 'docker-compose.yml'), 'utf8')));
  } catch (e) { fail++; console.log('  FAIL test crashed:', e.message); }
  if (srv) srv.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
