// v5.1: permanent delete after 3 days. Run: node test/retention.js
// Old messages, reactions and files must be gone for good: DB rows, files on disk, AND every trace inside the SQLite files.
// Newer ones must stay. Connected phones get a 'purge' event. The backup script keeps only the last 3 daily backups.
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os');
const Database = require('better-sqlite3');
const { io } = require('socket.io-client');
const PORT = 3995, URL = `http://127.0.0.1:${PORT}`, ORIGIN = 'https://veonreen.github.io';
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-ret-'));
let pass = 0, fail = 0;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 300)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (c) => c.repeat(64);
const DAY = 86400000;
const http = async (body) => (await (await fetch(URL + '/api', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify(body) })).json());
const sock = (token) => new Promise((res, rej) => {
  const s = io(URL, { auth: { token, vis: true }, transports: ['websocket'], extraHeaders: { Origin: ORIGIN }, reconnection: false });
  s.on('connect', () => res(s)); s.on('connect_error', rej);
});
const waitEv = (s, ev, pred = () => true, ms = 8000) => new Promise((res) => {
  const to = setTimeout(() => { s.off(ev, h); res(null); }, ms);
  const h = (d) => { if (pred(d)) { clearTimeout(to); s.off(ev, h); res(d); } };
  s.on(ev, h);
});
// does this marker text exist anywhere in the DB, its WAL, its journal, or the files folder?
const traces = (marker) => {
  const hits = [];
  for (const f of ['mychat.db', 'mychat.db-wal', 'mychat.db-journal', 'mychat.db-shm']) {
    const p = path.join(data, f); if (fs.existsSync(p) && fs.readFileSync(p).includes(marker)) hits.push(f);
  }
  const fd = path.join(data, 'files');
  for (const f of fs.readdirSync(fd)) if (fs.readFileSync(path.join(fd, f)).includes(marker)) hits.push('files/' + f);
  return hits;
};

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT, DATA_DIR: data, CLEANUP_EVERY_MS: '2000' }, stdio: ['ignore', 'inherit', 'inherit'] });
  await sleep(5000);
  const A = await http({ action: 'signup', username: 'alice', password: hex('a') });
  const B = await http({ action: 'signup', username: 'bob', password: hex('b') });
  const call = (tok, action, d = {}) => http({ action, token: tok, ...d });

  // ---- build the data: ids -> what they are ----
  const OLD_TEXT = 'MARKER-OLD-TEXT-' + 'x'.repeat(20), NEW_TEXT = 'MARKER-NEW-TEXT-' + 'y'.repeat(20);
  const OLD_FILE_BYTES = Buffer.from('MARKER-OLD-FILE-' + 'z'.repeat(40)), NEW_FILE_BYTES = Buffer.from('MARKER-NEW-FILE-' + 'w'.repeat(40));
  const send = (id, payload, extra = {}) => call(A.token, 'send', { id, to: B.uid, type: 'text', payload, ...extra });
  const upOld = await call(A.token, 'upload', { data: OLD_FILE_BYTES.toString('base64') });
  const upNew = await call(A.token, 'upload', { data: NEW_FILE_BYTES.toString('base64') });
  const upStray = await call(A.token, 'upload', { data: Buffer.from('MARKER-STRAY-FILE-' + 'q'.repeat(20)).toString('base64') });   // uploaded but never sent
  t('uploads work', upOld.ok && upNew.ok && upStray.ok, [upOld, upNew, upStray]);
  t('old text sent', (await send('mold00000001', OLD_TEXT)).ok);
  t('old text #2 (will carry a reaction)', (await send('mold00000002', OLD_TEXT + '-2')).ok);
  t('old photo sent', (await send('mold00000003', 'photo-old', { type: 'image', fileId: upOld.fileId })).ok);
  t('new text sent', (await send('mnew00000001', NEW_TEXT)).ok);
  t('new photo sent', (await send('mnew00000002', 'photo-new', { type: 'image', fileId: upNew.fileId })).ok);
  const REACT_OLD = 'MARKER-OLD-REACTION';
  t('reaction on the old message', (await call(B.token, 'react', { id: 'mold00000002', enc: REACT_OLD })).ok);
  // an old message that was never seen and one that was deleted by its author (tombstone): both must go too
  t('old message #4 (tombstone)', (await send('mold00000004', 'will-be-deleted')).ok);
  t('author deletes #4 (leaves a tombstone)', (await call(A.token, 'del', { id: 'mold00000004' })).ok);
  // a stray file on disk with no DB row, old (e.g. half-finished code change)
  const strayDisk = path.join(data, 'files', 'forgotten-old.rk'); fs.writeFileSync(strayDisk, 'MARKER-DISK-ORPHAN');
  const strayNew = path.join(data, 'files', 'forgotten-new.rk'); fs.writeFileSync(strayNew, 'MARKER-DISK-ORPHAN-NEW');

  // bob's phone is connected BEFORE the time travel, so it can hear the 'purge' event the job sends
  const sb = await sock(B.token);
  const evP = waitEv(sb, 'purge', (d) => d && typeof d.before === 'number', 12000);

  // ---- time travel: make "old" 4 days old, "new" 2 days old ----
  const now = Date.now();
  const db = new Database(path.join(data, 'mychat.db'));
  db.pragma('journal_mode = WAL');
  const upd = db.prepare('UPDATE messages SET ts=? WHERE id=?');
  for (const id of ['mold00000001', 'mold00000002', 'mold00000003', 'mold00000004']) upd.run(now - 4 * DAY, id);
  for (const id of ['mnew00000001', 'mnew00000002']) upd.run(now - 2 * DAY, id);
  db.prepare('UPDATE files SET ts=? WHERE fileId IN (?,?)').run(now - 4 * DAY, upOld.fileId, upStray.fileId);
  db.prepare('UPDATE files SET ts=? WHERE fileId=?').run(now - 2 * DAY, upNew.fileId);
  fs.utimesSync(strayDisk, new Date(now - 4 * DAY), new Date(now - 4 * DAY));
  fs.utimesSync(strayNew, new Date(now - 2 * DAY), new Date(now - 2 * DAY));
  t('sanity: the old text really is in the database files before cleanup', traces(OLD_TEXT).length > 0 || db.prepare("SELECT 1 FROM messages WHERE payload=?").get(OLD_TEXT) !== undefined);
  // the cleanup job runs on its own every 2 s in this test
  const ev = await evP;
  await sleep(2500);
  db.close();

  // ---- what is left? ----
  const dbr = new Database(path.join(data, 'mychat.db'), { readonly: true });
  const ids = dbr.prepare('SELECT id FROM messages ORDER BY id').all().map((r) => r.id);
  const fileRows = dbr.prepare('SELECT fileId FROM files').all().map((r) => r.fileId);
  dbr.close();
  t('old messages (incl. unseen and the tombstone) are deleted from the database', !ids.some((i) => i.startsWith('mold')), ids);
  t('2-day-old messages are still there', ids.includes('mnew00000001') && ids.includes('mnew00000002'), ids);
  t('old file rows are gone, the new one stays', !fileRows.includes(upOld.fileId) && !fileRows.includes(upStray.fileId) && fileRows.includes(upNew.fileId), fileRows);
  t('old file bytes are gone from disk', !fs.existsSync(path.join(data, 'files', upOld.fileId)) && !fs.existsSync(path.join(data, 'files', upStray.fileId)));
  t('the new file bytes are still on disk and unchanged', fs.existsSync(path.join(data, 'files', upNew.fileId)) && fs.readFileSync(path.join(data, 'files', upNew.fileId)).equals(NEW_FILE_BYTES));
  t('a stray old file with no DB row is removed, a young one is kept', !fs.existsSync(strayDisk) && fs.existsSync(strayNew));
  t('bob\'s phone got the purge event with a cutoff about 3 days ago', ev && Math.abs((Date.now() - ev.before) - 3 * DAY) < 60000, ev);

  // ---- NO TRACE: not in the db, wal, journal or any file ----
  for (const [name, m] of [['old text', OLD_TEXT], ['old text #2', OLD_TEXT + '-2'], ['old reaction', REACT_OLD], ['old file bytes', 'MARKER-OLD-FILE-'], ['stray upload', 'MARKER-STRAY-FILE-'], ['disk orphan', 'MARKER-DISK-ORPHAN']]) {
    const h = traces(m).filter((x) => !(m === 'MARKER-DISK-ORPHAN' && x === 'files/forgotten-new.rk'));
    t(`no trace of the ${name} anywhere (db, wal, journal, files)`, h.length === 0, h);
  }
  t('the new text is still readable by the owner (control)', traces(NEW_TEXT).length > 0);

  // ---- through the API, the way the phones ask ----
  const sy = await call(B.token, 'sync');
  const syIds = (sy.msgs || []).map((m) => m.id);
  t('sync returns only the 2 young messages', JSON.stringify(syIds.sort()) === JSON.stringify(['mnew00000001', 'mnew00000002']), syIds);
  const hist = await call(B.token, 'history', { peer: A.uid, before: Date.now() + 1000, limit: 50 });
  t('history ("load older") cannot bring old ones back', hist.ok && !hist.msgs.some((m) => m.id.startsWith('mold')), hist.msgs && hist.msgs.map((m) => m.id));
  t('asking for the deleted file fails', (await call(B.token, 'file', { fileId: upOld.fileId })).error === 'not_found');
  t('the young file still downloads', (await call(B.token, 'file', { fileId: upNew.fileId })).ok);

  // ---- running again changes nothing ----
  await sleep(2500);
  const dbr2 = new Database(path.join(data, 'mychat.db'), { readonly: true });
  t('a second run is harmless (2 young messages remain)', dbr2.prepare('SELECT COUNT(*) c FROM messages').get().c === 2);
  dbr2.close();
  sb.close(); srv.kill();

  // ---- backup script: only the last 3 daily backups survive ----
  const sh = fs.readFileSync(path.join(__dirname, '..', 'backup.sh'), 'utf8');
  const keep = Number((sh.match(/^KEEP_MIN=(\d+)/m) || [])[1]);
  t('backup.sh keeps backups by minutes (the old 14 days are gone)', keep > 0 && /-mmin \+"\$KEEP_MIN" -delete/.test(sh) && !/KEEP_DAYS=14/.test(sh), keep);
  // the daily backups from 0, 24, 48, 72, 96, 120 hours ago (each file is a few minutes younger than its schedule slot): which are kept?
  const ages = [0, 24, 48, 72, 96, 120].map((h) => h * 60 - 3);
  const kept = ages.filter((a) => !(a > keep));
  t('with one backup a day exactly 3 are kept (today, -1 day, -2 days)', kept.length === 3, { keep, kept });
  // nothing in the script still mentions 14 days
  t('backup.sh does not mention 14 days any more', !/14/.test(sh.replace(/age1[a-z0-9]+/, '')), sh.match(/.*14.*/g));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
