// v7.2: nothing is deleted on a timer. Run: node test/retention.js
// Very old messages, reactions, files and alert records stay on the server through restarts and waiting. Only what a person deletes goes
// (and then without a trace). The backup script keeps the last 14 daily backups.
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os');
const Database = require('better-sqlite3');
const PORT = 3995, URL = `http://127.0.0.1:${PORT}`, ORIGIN = 'https://veonreen.github.io';
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-keep-'));
let pass = 0, fail = 0, srv = null;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 300)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (c) => c.repeat(64);
const DAY = 86400000;
const http = async (body) => (await (await fetch(URL + '/api', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify(body) })).json());
async function start() {
  if (srv) { const gone = new Promise((r) => srv.once('exit', r)); srv.kill(); await gone; }
  // the old cleanup knobs are set on purpose: they must do nothing now
  srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATA_DIR: data, CLEANUP_EVERY_MS: '500', RETENTION_MS: '1000' }, stdio: ['ignore', 'inherit', 'inherit'] });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(URL + '/health')).ok) return; } catch (e) { /* not up yet */ } await sleep(500); }
  throw new Error('server did not start');
}
const traces = (marker) => {
  const hits = [];
  for (const f of ['mychat.db', 'mychat.db-wal', 'mychat.db-journal', 'mychat.db-shm']) {
    const p = path.join(data, f); if (fs.existsSync(p) && fs.readFileSync(p).includes(marker)) hits.push(f);
  }
  return hits;
};

(async () => {
  await start();
  const A = await http({ action: 'signup', username: 'alice', password: hex('a') });
  const B = await http({ action: 'signup', username: 'bob', password: hex('b') });
  const call = (tok, action, d = {}) => http({ action, token: tok, ...d });
  const BYTES = Buffer.from('MARKER-OLD-FILE-' + 'z'.repeat(40));
  const up = await call(A.token, 'upload', { data: BYTES.toString('base64') });
  const send = (id, payload, extra = {}) => call(A.token, 'send', { id, to: B.uid, type: 'text', payload, ...extra });
  t('old text, old photo and a message to be deleted are sent', (await send('mold00000001', 'MARKER-OLD-TEXT')).ok && (await send('mold00000002', 'photo', { type: 'image', fileId: up.fileId })).ok && (await send('mold00000003', 'MARKER-DELETE-ME')).ok);
  t('reaction on the old message', (await call(B.token, 'react', { id: 'mold00000001', enc: 'MARKER-OLD-REACTION' })).ok);
  t('an alert is recorded', (await call(A.token, 'ring', { test: true })).ok);

  // make all of it 400 days old
  const then = Date.now() - 400 * DAY;
  const db = new Database(path.join(data, 'mychat.db')); db.pragma('journal_mode = WAL');
  db.prepare('UPDATE messages SET ts=?').run(then); db.prepare('UPDATE files SET ts=?').run(then); db.prepare('UPDATE rings SET ts=?').run(then);
  db.close();
  fs.utimesSync(path.join(data, 'files', up.fileId), new Date(then), new Date(then));

  await start();                                         // the old job also ran shortly after every start
  await sleep(23000);                                    // ...20 s after start
  const dbr = new Database(path.join(data, 'mychat.db'), { readonly: true });
  const n = (tbl) => dbr.prepare('SELECT COUNT(*) c FROM ' + tbl).get().c;
  const counts = { messages: n('messages'), files: n('files'), rings: n('rings') };
  dbr.close();
  t('400-day-old messages, file rows and alert records are all still there', counts.messages === 3 && counts.files === 1 && counts.rings === 1, counts);
  t('the old file is still on disk, byte for byte', fs.existsSync(path.join(data, 'files', up.fileId)) && fs.readFileSync(path.join(data, 'files', up.fileId)).equals(BYTES));
  const sy = await call(B.token, 'sync');
  t('the phone gets them on sync, reaction included', sy.ok && sy.msgs.length === 3 && sy.msgs.find((m) => m.id === 'mold00000001').reacts && Object.values(sy.msgs.find((m) => m.id === 'mold00000001').reacts).includes('MARKER-OLD-REACTION'), sy.msgs);
  const hist = await call(B.token, 'history', { peer: A.uid, before: Date.now(), limit: 50 });
  t('"load older" returns them too', hist.ok && hist.msgs.length === 3, hist);
  t('the old photo still downloads', (await call(B.token, 'file', { fileId: up.fileId })).data === BYTES.toString('base64'));

  // what a person deletes is still really gone
  t('"delete for everyone" still works', (await call(A.token, 'del', { id: 'mold00000003' })).ok);
  await start();
  t('...and leaves no trace of the text in the database files', traces('MARKER-DELETE-ME').length === 0, traces('MARKER-DELETE-ME'));
  srv.kill();

  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  t('the server has no retention timer left', !/RETENTION|CLEANUP|DELETE FROM messages|DELETE FROM files WHERE ts|DELETE FROM rings/.test(src), src.match(/.*(RETENTION|CLEANUP|DELETE FROM (messages|rings)).*/g));
  const web = ['js/app.js', 'js/chat.js', 'js/api.js', 'js/stealth.js', 'index.html'].map((f) => fs.readFileSync(path.join(__dirname, '..', '..', 'docs', f), 'utf8')).join('\n');
  t('the web app has no clearing timer and no "disappear" text left', !/CLEAR_MS|MAX_AGE_MS|purgeExpired|disappear/i.test(web), web.match(/.*(CLEAR_MS|MAX_AGE_MS|purgeExpired|disappear).*/gi));

  // ---- backup script: the last 14 daily backups survive ----
  const sh = fs.readFileSync(path.join(__dirname, '..', 'backup.sh'), 'utf8');
  const keep = Number((sh.match(/^KEEP_MIN=(\d+)/m) || [])[1]);
  t('backup.sh deletes by age with KEEP_MIN', keep > 0 && /-mmin \+"\$KEEP_MIN" -delete/.test(sh), keep);
  const ages = Array.from({ length: 20 }, (_, i) => i * 24 * 60 - 3);       // daily backups 0..19 days ago, each a few minutes younger than its slot
  const kept = ages.filter((a) => !(a > keep));
  t('with one backup a day exactly 14 are kept', kept.length === 14, { keep, n: kept.length });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); if (srv) srv.kill(); process.exit(2); });
