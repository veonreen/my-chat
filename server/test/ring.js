// v6 "Ring" (wake-up call) + Android FCM alerts. Run: node test/ring.js
// A local MOCK of Google (OAuth + FCM) is used: nothing leaves this PC. The mock really verifies the signed JWT.
const { spawn } = require('child_process');
const http = require('http'), path = require('path'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const Database = require('better-sqlite3');
const { io } = require('socket.io-client');
const PORT = 3993, PORT2 = 3992, MOCK = 3991, ORIGIN = 'https://veonreen.github.io';
const URL = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 300)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (c) => c.repeat(64);

// ---------- mock Google ----------
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const sa = { type: 'service_account', project_id: 'galaxy-test', client_email: 'ring-test@galaxy-test.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: `http://127.0.0.1:${MOCK}/token` };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-ring-'));
const saFile = path.join(tmp, 'sa.json'); fs.writeFileSync(saFile, JSON.stringify(sa));
const mock = { jwtOk: false, jwtClaims: null, tokenCalls: 0, sent: [] };
const mockServer = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (req.url === '/token') {
      mock.tokenCalls++;
      const a = new URLSearchParams(body).get('assertion') || '', [h, c, sg] = a.split('.');
      try { mock.jwtOk = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + c), publicKey, Buffer.from(sg, 'base64url')); mock.jwtClaims = JSON.parse(Buffer.from(c, 'base64url').toString()); } catch (e) { mock.jwtOk = false; }
      res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ access_token: 'tok123', expires_in: 3600 }));
    }
    const m = req.url.match(/^\/v1\/projects\/galaxy-test\/messages:send$/);
    if (!m || req.headers.authorization !== 'Bearer tok123') { res.statusCode = 401; return res.end('{}'); }
    const msg = JSON.parse(body).message; mock.sent.push({ ...msg, at: Date.now() });
    res.setHeader('Content-Type', 'application/json');
    if (String(msg.token).startsWith('dead')) { res.statusCode = 404; return res.end(JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } })); }
    res.end(JSON.stringify({ name: 'projects/galaxy-test/messages/1' }));
  });
}).listen(MOCK);
const sentTo = (token, from = 0) => mock.sent.filter((m) => m.token === token && m.at >= from);

// ---------- helpers ----------
const post = (port) => async (b) => (await (await fetch(`http://127.0.0.1:${port}/api`, { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify(b) })).json());
const sock = (port, token, vis = true) => new Promise((res, rej) => {
  const s = io(`http://127.0.0.1:${port}`, { auth: { token, vis }, transports: ['websocket'], extraHeaders: { Origin: ORIGIN }, reconnection: false });
  s.on('connect', () => res(s)); s.on('connect_error', rej);
});
const waitEv = (s, ev, pred = () => true, ms = 4000) => new Promise((res) => {
  const to = setTimeout(() => { s.off(ev, h); res(null); }, ms);
  const h = (d) => { if (pred(d)) { clearTimeout(to); s.off(ev, h); res(d); } };
  s.on(ev, h);
});
const start = (port, env, dataDir) => spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: port, DATA_DIR: dataDir, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });

(async () => {
  // =================== instance 2: defaults, no Firebase file at all ===================
  const d2 = fs.mkdtempSync(path.join(tmp, 'd2-'));
  const srv2 = start(PORT2, { FCM_SA_FILE: path.join(tmp, 'does-not-exist.json') }, d2);
  let log2 = ''; srv2.stdout.on('data', (c) => (log2 += c));
  await sleep(5000);
  const http2 = post(PORT2);
  const A2 = await http2({ action: 'signup', username: 'alice', password: hex('a') }), B2 = await http2({ action: 'signup', username: 'bob', password: hex('b') });
  const sb2 = await sock(PORT2, B2.token);
  const evP2 = waitEv(sb2, 'ring');
  const r1 = await http2({ action: 'ring', token: A2.token });
  t('[no Firebase file] ring still works for open browser tabs', r1.ok && r1.ring.state === 'ringing' && (await evP2) !== null, r1);
  t('default cooldown is 30 seconds', r1.ring && r1.ring.cooldown === 30, r1);
  const r2 = await http2({ action: 'ring', token: A2.token });
  t('a second ring right away is refused (1 per 30 s) with the time left', r2.error === 'too_soon' && r2.retryIn >= 28 && r2.retryIn <= 30, r2);
  t('server says FCM is off in its log', /FCM: off/.test(log2), log2);
  sb2.close(); srv2.kill();

  // =================== instance 1: mock Firebase, quick timers ===================
  const d1 = fs.mkdtempSync(path.join(tmp, 'd1-'));
  const srv = start(PORT, { FCM_SA_FILE: saFile, FCM_ENDPOINT: `http://127.0.0.1:${MOCK}`, RING_TIMEOUT_MS: '2500', RING_COOLDOWN_MS: '1200', RING_MAX_PER_HOUR: '3', CLEANUP_EVERY_MS: '2000' }, d1);
  let log1 = ''; srv.stdout.on('data', (c) => (log1 += c));
  await sleep(5000);
  const api = post(PORT);
  const call = (tok, action, d = {}) => api({ action, token: tok, ...d });
  t('server says FCM is on', /FCM: on/.test(log1), log1);
  const A = await api({ action: 'signup', username: 'alice', password: hex('a') });
  const B = await api({ action: 'signup', username: 'bob', password: hex('b') });
  const sa_ = await sock(PORT, A.token), sb = await sock(PORT, B.token);

  // ---- registering phones ----
  t('fcmreg needs a login', (await api({ action: 'fcmreg', token: 'x'.repeat(40), fcm: 'f'.repeat(40) })).error === 'auth');
  t('a junk token is refused', (await call(B.token, 'fcmreg', { fcm: 'short' })).error === 'bad_token');
  const TB1 = 'bobphone-' + 'a'.repeat(60), TB2 = 'dead-bobold-' + 'b'.repeat(60), TA1 = 'alicephone-' + 'c'.repeat(60);
  t('bob registers 2 phones', (await call(B.token, 'fcmreg', { fcm: TB1 })).ok && (await call(B.token, 'fcmreg', { fcm: TB2 })).ok);
  t('alice registers her phone', (await call(A.token, 'fcmreg', { fcm: TA1 })).ok);
  t('registering the same phone twice is fine', (await call(B.token, 'fcmreg', { fcm: TB1 })).ok);
  t('ring needs a login', (await api({ action: 'ring' })).error === 'unknown_action' || (await api({ action: 'ring', token: 'y'.repeat(40) })).error === 'auth');

  // ---- ring #1: delivery ----
  const t0 = Date.now();
  const evRing = waitEv(sb, 'ring'), evAliceNoRing = waitEv(sa_, 'ring', () => true, 1500);
  const R1 = await call(A.token, 'ring');
  t('alice rings: ok and the state is ringing', R1.ok && R1.ring.state === 'ringing' && /^r[a-f0-9]{14}$/.test(R1.ring.id), R1);
  const ringEv = await evRing;
  t('bob\'s open tab gets the ring event (id + one-time token only)', ringEv && ringEv.id === R1.ring.id && /^[a-f0-9]{32}$/.test(ringEv.ack) && Object.keys(ringEv).sort().join() === 'ack,id', ringEv);
  t('alice herself does not get a ring', (await evAliceNoRing) === null);
  await sleep(600);
  const toB1 = sentTo(TB1, t0), toB2 = sentTo(TB2, t0), toA1 = sentTo(TA1, t0);
  t('bob\'s phone got ONE FCM message, alice\'s phone none', toB1.length === 1 && toA1.length === 0, { b1: toB1.length, a1: toA1.length });
  const m = toB1[0] || {};
  t('FCM data is exactly {t:"r", i, a} and all values are strings', m.data && Object.keys(m.data).sort().join() === 'a,i,t' && m.data.t === 'r' && m.data.i === R1.ring.id && m.data.a === ringEv.ack && Object.values(m.data).every((v) => typeof v === 'string'), m.data);
  t('STEALTH: no notification block, no names, no text anywhere in the message', !m.notification && !/alice|bob|galaxy|star|chat|message/i.test(JSON.stringify(m.data)) && !('notification' in m), m);
  t('priority is HIGH and it expires with the ring (3 s)', m.android && m.android.priority === 'HIGH' && m.android.ttl === '3s', m.android);
  t('the OAuth token request was a valid RS256-signed JWT for the messaging scope', mock.jwtOk && mock.jwtClaims && mock.jwtClaims.iss === sa.client_email && /firebase\.messaging/.test(mock.jwtClaims.scope) && mock.jwtClaims.aud === sa.token_uri, mock.jwtClaims);
  t('the Google token is reused (one OAuth call for many messages)', mock.tokenCalls === 1, mock.tokenCalls);
  const dbq = new Database(path.join(d1, 'mychat.db'), { readonly: true });
  t('an unregistered (dead) phone is removed from the database', !dbq.prepare('SELECT 1 FROM fcm_tokens WHERE token=?').get(TB2) && !!dbq.prepare('SELECT 1 FROM fcm_tokens WHERE token=?').get(TB1));
  t('the database keeps only a hash of the one-time token', !fs.readFileSync(path.join(d1, 'mychat.db')).includes(ringEv.ack) && !fs.existsSync(path.join(d1, 'mychat.db-wal')) || !fs.readFileSync(path.join(d1, 'mychat.db-wal')).includes(ringEv.ack));

  // ---- ringack: seen -> answered ----
  const ack = (a, s) => api({ action: 'ringack', ack: a, state: s });
  t('a wrong token is refused', (await ack('0'.repeat(32), 'seen')).error === 'not_found');
  t('a malformed token / state is refused', (await ack('zz', 'seen')).error === 'bad_request' && (await ack(ringEv.ack, 'bogus')).error === 'bad_request');
  const evSeen = waitEv(sa_, 'ringstate', (d) => d.state === 'seen');
  const a1 = await ack(ringEv.ack, 'seen');
  const seen = await evSeen;
  t('"seen" works without any login and the caller sees Seen', a1.ok && seen && seen.id === R1.ring.id, [a1, seen]);
  t('"seen" twice changes nothing', (await ack(ringEv.ack, 'seen')).state === 'seen');
  const evStop = waitEv(sb, 'ringstop'), evAns = waitEv(sa_, 'ringstate', (d) => d.state === 'answered');
  const tAns = Date.now();
  const a2 = await ack(ringEv.ack, 'answered');
  t('answering: the caller sees Answered', a2.ok && (await evAns) !== null, a2);
  t('answering stops the ring on bob\'s other devices (socket)', (await evStop) !== null);
  await sleep(500);
  const stopMsg = sentTo(TB1, tAns).find((x) => x.data.t === 'x');
  t('answering sends a "stop" FCM message to bob\'s phones', stopMsg && stopMsg.data.i === R1.ring.id && !stopMsg.notification, sentTo(TB1, tAns));
  t('after it is over, a late "declined" is ignored', (await ack(ringEv.ack, 'declined')).state === 'answered');

  // ---- ring #2: cooldown, then decline ----
  await sleep(1300);
  const evRing2 = waitEv(sb, 'ring'); const R2 = await call(A.token, 'ring'); const ring2 = await evRing2;
  t('after the cooldown ringing works again', R2.ok && ring2 && ring2.id === R2.ring.id, R2);
  const R2a = await call(A.token, 'ring');
  t('ringing again right away is refused with the seconds left', R2a.error === 'too_soon' && R2a.retryIn >= 1 && R2a.retryIn <= 2, R2a);
  const evDecl = waitEv(sa_, 'ringstate', (d) => d.state === 'declined');
  await ack(ring2.ack, 'declined');
  t('declining: the caller sees Declined', (await evDecl) !== null);

  // ---- ring #3: nobody answers => No answer ----
  await sleep(1300);
  const evRing3 = waitEv(sb, 'ring'); const R3 = await call(A.token, 'ring'); const ring3 = await evRing3;
  const evMiss = waitEv(sa_, 'ringstate', (d) => d.state === 'missed', 9000), evStop3 = waitEv(sb, 'ringstop', () => true, 9000);
  t('ring #3 started', R3.ok);
  t('with no answer the caller sees "missed" after the ring time', (await evMiss) !== null);
  t('...and the ring is stopped everywhere', (await evStop3) !== null);
  t('answering a missed ring does nothing', (await ack(ring3.ack, 'answered')).state === 'missed');

  // ---- hourly cap (3 here) and test ring ----
  await sleep(1300);
  const R4 = await call(A.token, 'ring');
  t('more than the hourly limit is refused', R4.error === 'too_many', R4);
  const tt = Date.now();
  const evOwn = waitEv(sa_, 'ring');
  const RT = await call(A.token, 'ring', { test: true });
  t('"Ring test" is not blocked by the limits and rings MY OWN devices', RT.ok && (await evOwn) !== null, RT);
  await sleep(600);
  t('...the FCM message went to alice\'s phone, not bob\'s', sentTo(TA1, tt).length === 1 && sentTo(TB1, tt).length === 0, { a: sentTo(TA1, tt).length, b: sentTo(TB1, tt).length });
  t('...and a second test ring is also cooled down', (await call(A.token, 'ring', { test: true })).error === 'too_soon');

  // ---- message alert (new star) for the Android app ----
  sb.close(); const sbHidden = await sock(PORT, B.token, false);        // bob is connected but not looking
  const tm = Date.now();
  const S1 = await call(A.token, 'send', { id: 'mstar00000001', to: B.uid, type: 'text', payload: 'SECRET-TEXT-NEVER-IN-FCM' });
  await sleep(700);
  const alerts = sentTo(TB1, tm).filter((x) => x.data.t === 's');
  t('a new message sends a quiet FCM "star" alert to the offline phone', S1.ok && alerts.length === 1 && Object.keys(alerts[0].data).join() === 't', alerts);
  t('STEALTH: the alert carries no text, names or sender', alerts[0] && !JSON.stringify(alerts[0]).includes('SECRET') && !alerts[0].notification);
  const sbLook = await sock(PORT, B.token, true); sbHidden.close(); await sleep(300);
  const tm2 = Date.now();
  await call(A.token, 'send', { id: 'mstar00000002', to: B.uid, type: 'text', payload: 'second' });
  await sleep(600);
  t('no alert while bob is looking at the chat', sentTo(TB1, tm2).filter((x) => x.data.t === 's').length === 0);
  sbLook.close();

  // ---- logout removes only that phone ----
  await call(B.token, 'fcmreg', { fcm: 'bobsecond-' + 'd'.repeat(60) });
  const lo = await call(B.token, 'logout', { fcmToken: TB1 });
  const left = dbq.prepare('SELECT token FROM fcm_tokens WHERE uid=?').all(B.uid).map((r) => r.token);
  t('logging out removes only that phone\'s address', lo.ok && !left.includes(TB1) && left.some((x) => x.startsWith('bobsecond-')), left);

  // ---- the ring records are deleted with the 3-day cleanup ----
  const dbw = new Database(path.join(d1, 'mychat.db')); dbw.pragma('journal_mode = WAL');
  dbw.prepare('UPDATE rings SET ts=?').run(Date.now() - 4 * 86400000); dbw.close();
  await sleep(4500);
  t('ring records older than 3 days are deleted by the cleanup job', dbq.prepare('SELECT COUNT(*) c FROM rings').get().c === 0);
  dbq.close();

  srv.kill(); mockServer.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
