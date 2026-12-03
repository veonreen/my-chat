/* BrainSkillz: game progress sync + 1v1 matches. NEW tables only (the chat tables are never touched).
 * Routes (POST, JSON text body with the normal session token):
 *   /api/game/sync          { state }            -> merged state (stars/xp: higher wins; wallet: last writer wins)
 *   /api/game/match/new     { level }            -> new match against the other player (same level + same seed for both)
 *   /api/game/match/list    {}                   -> my recent matches + win/loss record
 *   /api/game/match/submit  { id, score, ms }    -> store my result; when both are in, the match is finished
 * Local-first: the game works without any of this; sync only merges and never takes progress away. */
const crypto = require('crypto');

module.exports = function installGame({ app, db, authToken, E, limiter, errOut, notify, emitTo, otherUser }) {
  db.exec(`
CREATE TABLE IF NOT EXISTS game_state (uid TEXT PRIMARY KEY, brains INTEGER DEFAULT 5, xp INTEGER DEFAULT 0, clears INTEGER DEFAULT 0, streak_n INTEGER DEFAULT 0, streak_last TEXT DEFAULT '', streak_best INTEGER DEFAULT 0, freezes INTEGER DEFAULT 0, last_chest INTEGER DEFAULT -9, wallet_upd INTEGER DEFAULT 0, upd INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS game_levels (uid TEXT NOT NULL, level INTEGER NOT NULL, stars INTEGER DEFAULT 0, score INTEGER DEFAULT 0, ms INTEGER DEFAULT 0, PRIMARY KEY (uid, level));
CREATE TABLE IF NOT EXISTS game_daily (uid TEXT NOT NULL, day TEXT NOT NULL, done INTEGER DEFAULT 0, PRIMARY KEY (uid, day));
CREATE TABLE IF NOT EXISTS game_matches (id TEXT PRIMARY KEY, seed TEXT NOT NULL, level INTEGER NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL, a_score INTEGER, a_ms INTEGER, b_score INTEGER, b_ms INTEGER, status TEXT NOT NULL DEFAULT 'open', created INTEGER, upd INTEGER);
`);
  const q = {
    getState: db.prepare('SELECT * FROM game_state WHERE uid=?'),
    putState: db.prepare('INSERT INTO game_state(uid,brains,xp,clears,streak_n,streak_last,streak_best,freezes,last_chest,wallet_upd,upd) VALUES(@uid,@brains,@xp,@clears,@streak_n,@streak_last,@streak_best,@freezes,@last_chest,@wallet_upd,@upd) ON CONFLICT(uid) DO UPDATE SET brains=@brains,xp=@xp,clears=@clears,streak_n=@streak_n,streak_last=@streak_last,streak_best=@streak_best,freezes=@freezes,last_chest=@last_chest,wallet_upd=@wallet_upd,upd=@upd'),
    levels: db.prepare('SELECT level,stars,score,ms FROM game_levels WHERE uid=?'),
    putLevel: db.prepare('INSERT INTO game_levels(uid,level,stars,score,ms) VALUES(?,?,?,?,?) ON CONFLICT(uid,level) DO UPDATE SET stars=excluded.stars,score=excluded.score,ms=excluded.ms'),
    daily: db.prepare('SELECT day,done FROM game_daily WHERE uid=? ORDER BY day DESC LIMIT 60'),
    putDaily: db.prepare('INSERT INTO game_daily(uid,day,done) VALUES(?,?,?) ON CONFLICT(uid,day) DO UPDATE SET done=excluded.done'),
    insMatch: db.prepare('INSERT INTO game_matches(id,seed,level,a,b,status,created,upd) VALUES(?,?,?,?,?,?,?,?)'),
    match: db.prepare('SELECT * FROM game_matches WHERE id=?'),
    myMatches: db.prepare('SELECT * FROM game_matches WHERE a=? OR b=? ORDER BY created DESC LIMIT 20'),
    openCount: db.prepare("SELECT COUNT(*) c FROM game_matches WHERE (a=? OR b=?) AND status='open'"),
    setA: db.prepare('UPDATE game_matches SET a_score=?, a_ms=?, status=?, upd=? WHERE id=?'),
    setB: db.prepare('UPDATE game_matches SET b_score=?, b_ms=?, status=?, upd=? WHERE id=?'),
    allMine: db.prepare("SELECT * FROM game_matches WHERE (a=? OR b=?) AND status='done'"),
  };
  const int = (v, lo, hi, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };

  function load(uid) {
    const s = q.getState.get(uid) || { brains: 5, xp: 0, clears: 0, streak_n: 0, streak_last: '', streak_best: 0, freezes: 0, last_chest: -9, wallet_upd: 0 };
    const o = { brains: s.brains, xp: s.xp, clears: s.clears, lastChest: s.last_chest, wallet_upd: s.wallet_upd, streak: { n: s.streak_n, last: s.streak_last, best: s.streak_best, freezes: s.freezes }, stars: {}, best: {}, bestMs: {}, dailyDone: {} };
    q.levels.all(uid).forEach((r) => { o.stars[r.level] = r.stars; o.best[r.level] = r.score; o.bestMs[r.level] = r.ms; });
    q.daily.all(uid).forEach((r) => { o.dailyDone[r.day] = r.done; });
    return o;
  }
  /** Same rules as BS.mergeState in docs/js/game/store.js. */
  function merge(a, b) {
    const o = JSON.parse(JSON.stringify(a));
    for (const k in b.stars) {
      const bs = b.stars[k] || 0, as = o.stars[k] || 0;
      if (bs > as || (bs === as && (b.best[k] || 0) > (o.best[k] || 0))) { o.stars[k] = bs; o.best[k] = b.best[k] || 0; o.bestMs[k] = b.bestMs[k] || 0; }
    }
    o.xp = Math.max(o.xp, b.xp); o.clears = Math.max(o.clears, b.clears);
    for (const d in b.dailyDone) o.dailyDone[d] = Math.max(o.dailyDone[d] || 0, b.dailyDone[d]);
    if (b.wallet_upd > o.wallet_upd) { o.brains = b.brains; o.wallet_upd = b.wallet_upd; o.streak = Object.assign({}, b.streak); o.lastChest = b.lastChest; }
    o.streak.best = Math.max(a.streak.best || 0, b.streak.best || 0, o.streak.n || 0);
    return o;
  }
  function clean(x) {
    x = x && typeof x === 'object' ? x : {};
    const st = x.streak && typeof x.streak === 'object' ? x.streak : {};
    const o = { brains: int(x.brains, 0, 100000, 5), xp: int(x.xp, 0, 1000000, 0), clears: int(x.clears, 0, 100, 0), lastChest: int(x.lastChest, -9, 100, -9), wallet_upd: int(x.wallet_upd, 0, Date.now() + 86400000, 0), streak: { n: int(st.n, 0, 10000, 0), last: /^\d{4}-\d{2}-\d{2}$/.test(st.last) ? st.last : '', best: int(st.best, 0, 10000, 0), freezes: int(st.freezes, 0, 100, 0) }, stars: {}, best: {}, bestMs: {}, dailyDone: {} };
    for (const k in (x.stars || {})) { const l = Number(k); if (!Number.isInteger(l) || l < 1 || l > 100) continue; o.stars[l] = int(x.stars[k], 0, 5, 0); o.best[l] = int((x.best || {})[k], 0, 100, 0); o.bestMs[l] = int((x.bestMs || {})[k], 0, 36000000, 0); }
    let n = 0; for (const d in (x.dailyDone || {})) { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && n++ < 60) o.dailyDone[d] = int(x.dailyDone[d], 0, 3, 0); }
    return o;
  }
  function save(uid, s) {
    db.transaction(() => {
      q.putState.run({ uid, brains: s.brains, xp: s.xp, clears: s.clears, streak_n: s.streak.n, streak_last: s.streak.last, streak_best: s.streak.best, freezes: s.streak.freezes, last_chest: s.lastChest, wallet_upd: s.wallet_upd, upd: Date.now() });
      for (const k in s.stars) q.putLevel.run(uid, Number(k), s.stars[k], s.best[k] || 0, s.bestMs[k] || 0);
      for (const d in s.dailyDone) q.putDaily.run(uid, d, s.dailyDone[d]);
    })();
  }

  function route(name, fn) {
    app.post('/api/game/' + name, limiter, async (req, res) => {
      try {
        const body = JSON.parse(req.body || '{}'); const uid = authToken(body.token);
        res.json(Object.assign({ ok: true }, await fn(uid, body)));
      } catch (e) { res.json(e instanceof SyntaxError ? { ok: false, error: 'bad_request' } : errOut(e)); }
    });
  }
  route('sync', (uid, b) => {
    const merged = merge(load(uid), clean(b.state));
    save(uid, merged);
    return { state: merged };
  });

  const view = (m, uid) => {
    const mine = m.a === uid, my = mine ? { score: m.a_score, ms: m.a_ms } : { score: m.b_score, ms: m.b_ms }, their = mine ? { score: m.b_score, ms: m.b_ms } : { score: m.a_score, ms: m.a_ms };
    const iDone = my.score != null, tDone = their.score != null;
    let result = 'waiting';
    if (iDone && tDone) result = my.score > their.score || (my.score === their.score && my.ms < their.ms) ? 'won' : my.score === their.score && my.ms === their.ms ? 'tie' : 'lost';
    else if (!iDone) result = 'your_turn';
    return { id: m.id, level: m.level, seed: m.seed, created: m.created, mine: iDone ? my : null, theirs: iDone && tDone ? their : null, theirDone: tDone, result, by: m.a === uid ? 'me' : 'them' };
  };
  route('match/new', (uid, b) => {
    const other = otherUser(uid); if (!other) throw new E('no_partner', 'Nobody to play yet');
    if (q.openCount.get(uid, uid).c >= 5) throw new E('too_many', 'Finish your open matches first');
    const level = int(b.level, 1, 100, 1), id = crypto.randomBytes(8).toString('hex'), seed = crypto.randomBytes(6).toString('hex'), now = Date.now();
    q.insMatch.run(id, seed, level, uid, other, 'open', now, now);
    notify(other); emitTo(other, 'gmatch', { id });
    return { match: view(q.match.get(id), uid) };
  });
  route('match/list', (uid) => {
    const rows = q.myMatches.all(uid, uid).map((m) => view(m, uid));
    let w = 0, l = 0; q.allMine.all(uid, uid).forEach((m) => { const r = view(m, uid).result; if (r === 'won') w++; else if (r === 'lost') l++; });
    return { matches: rows, won: w, lost: l, partner: !!otherUser(uid) };
  });
  route('match/submit', (uid, b) => {
    const m = q.match.get(String(b.id || '')); if (!m || (m.a !== uid && m.b !== uid)) throw new E('not_found', 'Match not found');
    const score = Number(b.score), ms = Number(b.ms);
    if (!Number.isInteger(score) || score < 0 || score > 100 || !Number.isFinite(ms) || ms > 3600000 || ms < 2500) throw new E('bad_result', 'Result not accepted');      // nobody clears a level in under 2.5 s
    const mine = m.a === uid; if ((mine ? m.a_score : m.b_score) != null) return { match: view(m, uid), again: true };
    const other = mine ? m.b_score : m.a_score, status = other != null ? 'done' : 'open', now = Date.now();
    (mine ? q.setA : q.setB).run(score, ms, status, now, m.id);
    const other_uid = mine ? m.b : m.a;
    notify(other_uid); emitTo(other_uid, 'gmatch', { id: m.id });
    return { match: view(q.match.get(m.id), uid) };
  });
  return { merge, load, clean };
};
