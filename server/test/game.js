// v7 BrainSkillz: game sync + 1v1 matches. Run: node test/game.js   (local server on a temp data folder; nothing leaves this PC)
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), os = require('os');
const Database = require('better-sqlite3');
const { io } = require('socket.io-client');
const PORT = 3994, ORIGIN = 'https://veonreen.github.io';
let pass = 0, fail = 0;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 300)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (c) => c.repeat(64);
const post = async (b) => (await (await fetch(`http://127.0.0.1:${PORT}/api`, { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify(b) })).json());
const game = async (name, token, b) => (await (await fetch(`http://127.0.0.1:${PORT}/api/game/${name}`, { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: ORIGIN }, body: JSON.stringify({ token, ...(b || {}) }) })).json());
const sock = (token) => new Promise((res, rej) => { const s = io(`http://127.0.0.1:${PORT}`, { auth: { token, vis: false }, transports: ['websocket'], extraHeaders: { Origin: ORIGIN }, reconnection: false }); s.on('connect', () => res(s)); s.on('connect_error', rej); });
const waitEv = (s, ev, ms = 3000) => new Promise((res) => { const to = setTimeout(() => res(null), ms); s.once(ev, (d) => { clearTimeout(to); res(d); }); });

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mychat-game-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DATA_DIR: dir }, stdio: ['ignore', 'inherit', 'inherit'] });
  await sleep(4500);
  const a = await post({ action: 'signup', username: 'ann', password: hex('a'), ua: 't' });
  const b = await post({ action: 'signup', username: 'ben', password: hex('b'), ua: 't' });
  t('two accounts', a.ok && b.ok);
  const TA = a.token, TB = b.token;

  // auth
  t('sync needs a session', (await game('sync', 'x'.repeat(40), { state: {} })).error === 'auth');
  t('bad body rejected', (await (await fetch(`http://127.0.0.1:${PORT}/api/game/sync`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{nope' })).json()).error === 'bad_request');

  // sync: first push
  const s1 = { brains: 9, xp: 120, clears: 3, lastChest: 2, wallet_upd: 1000, streak: { n: 2, last: '2026-12-01', best: 2, freezes: 1 }, stars: { 1: 5, 2: 3, 3: 2 }, best: { 1: 98, 2: 72, 3: 55 }, bestMs: { 1: 9000, 2: 12000, 3: 15000 }, dailyDone: { '2026-12-01': 3 } };
  const r1 = await game('sync', TA, { state: s1 });
  t('first sync ok', r1.ok && r1.state.stars[1] === 5 && r1.state.brains === 9 && r1.state.dailyDone['2026-12-01'] === 3, r1);
  // a second device with older wallet but better level 3 + more xp
  const s2 = { brains: 4, xp: 200, clears: 4, lastChest: 3, wallet_upd: 500, streak: { n: 1, last: '2026-12-02', best: 1, freezes: 0 }, stars: { 3: 4, 4: 1 }, best: { 3: 88, 4: 51 }, bestMs: { 3: 8000, 4: 20000 }, dailyDone: { '2026-12-02': 1 } };
  const r2 = await game('sync', TA, { state: s2 });
  t('stars: higher wins, never goes down', r2.state.stars[3] === 4 && r2.state.stars[1] === 5 && r2.state.stars[4] === 1, r2.state.stars);
  t('xp: max', r2.state.xp === 200);
  t('wallet: last writer wins (older write ignored)', r2.state.brains === 9 && r2.state.wallet_upd === 1000 && r2.state.streak.n === 2, r2.state);
  t('streak best kept', r2.state.streak.best === 2);
  t('daily days merged', r2.state.dailyDone['2026-12-01'] === 3 && r2.state.dailyDone['2026-12-02'] === 1);
  const r3 = await game('sync', TA, { state: { ...s2, wallet_upd: 2000, brains: 6 } });
  t('newer wallet wins', r3.state.brains === 6 && r3.state.wallet_upd === 2000, r3.state);
  // abuse: junk is clamped
  const r4 = await game('sync', TB, { state: { brains: 1e12, xp: -5, wallet_upd: 5, stars: { 0: 5, 101: 5, 7: 99, abc: 3 }, best: { 7: 1000 }, streak: { last: 'not-a-date' }, dailyDone: { bad: 9, '2026-12-02': 99 } } });
  t('junk clamped', r4.ok && r4.state.brains === 100000 && r4.state.xp === 0 && Object.keys(r4.state.stars).join() === '7' && r4.state.stars[7] === 5 && r4.state.best[7] === 100 && r4.state.streak.last === '' && r4.state.dailyDone['2026-12-02'] === 3 && !r4.state.dailyDone.bad, r4.state);
  t('users are separate', (await game('sync', TB, { state: {} })).state.stars[1] === undefined);
  // game tables are separate: chat tables untouched
  const db = new Database(path.join(dir, 'mychat.db'), { readonly: true });
  t('new tables exist', ['game_state', 'game_levels', 'game_daily', 'game_matches'].every((n) => db.prepare("SELECT name FROM sqlite_master WHERE name=?").get(n)));
  t('chat tables untouched', db.prepare('SELECT COUNT(*) c FROM messages').get().c === 0);
  db.close();

  // 1v1
  const sa = await sock(TA), sb = await sock(TB);
  const ev = waitEv(sb, 'gmatch');
  const n1 = await game('match/new', TA, { level: 7 });
  t('match created', n1.ok && n1.match.level === 7 && n1.match.result === 'your_turn' && n1.match.seed.length === 12, n1);
  t('partner got a live event', !!(await ev));
  const l0 = await game('match/list', TB);
  t('partner sees it as their turn', l0.matches.length === 1 && l0.matches[0].result === 'your_turn' && l0.matches[0].seed === n1.match.seed && l0.matches[0].level === 7, l0);
  t('too fast rejected', (await game('match/submit', TA, { id: n1.match.id, score: 100, ms: 900 })).error === 'bad_result');
  t('bad score rejected', (await game('match/submit', TA, { id: n1.match.id, score: 500, ms: 9000 })).error === 'bad_result');
  const sub1 = await game('match/submit', TA, { id: n1.match.id, score: 80, ms: 30000 });
  t('first result stored, waiting', sub1.ok && sub1.match.result === 'waiting' && sub1.match.theirs === null, sub1);
  t('resubmit does not overwrite', (await game('match/submit', TA, { id: n1.match.id, score: 99, ms: 30000 })).match.mine.score === 80);
  const ev2 = waitEv(sa, 'gmatch');
  const sub2 = await game('match/submit', TB, { id: n1.match.id, score: 91, ms: 28000 });
  t('second result finishes it', sub2.ok && sub2.match.result === 'won' && sub2.match.theirs.score === 80, sub2);
  t('first player is told live', !!(await ev2));
  const la = await game('match/list', TA);
  t('loser sees lost + record', la.matches[0].result === 'lost' && la.lost === 1 && la.won === 0, la);
  const lb = await game('match/list', TB);
  t('winner record', lb.won === 1 && lb.lost === 0);
  // tie broken by time
  const n2 = await game('match/new', TA, { level: 1 });
  await game('match/submit', TA, { id: n2.match.id, score: 70, ms: 20000 });
  const s5 = await game('match/submit', TB, { id: n2.match.id, score: 70, ms: 15000 });
  t('tie -> faster time wins', s5.match.result === 'won', s5);
  t('stranger cannot touch a match', (await game('match/submit', 'z'.repeat(64), { id: n2.match.id, score: 1, ms: 9999 })).error === 'auth');
  // open-match limit
  let last; for (let i = 0; i < 6; i++) last = await game('match/new', TA, { level: 2 });
  t('open matches are limited', last.ok === false && last.error === 'too_many', last);
  // existing chat API still answers
  t('chat config still works', (await post({ action: 'config' })).ok === true);
  sa.close(); sb.close(); srv.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
