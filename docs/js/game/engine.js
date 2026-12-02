/* BrainSkillz: level engine. Pure functions only (no DOM), so a bot / Node test can use them too.
 * Levels are generated from seeds: 100 levels = 10 zones x 10. */
(function (root) {
  const E = {};
  const BS = (root.BS = root.BS || {});

  // ---- seeded random ----
  E.hash = function (s) {
    s = String(s); let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  E.rng = function (seed) {
    let a = (typeof seed === 'string' ? E.hash(seed) : seed >>> 0) || 1;
    const r = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = (n) => Math.floor(r() * n);
    r.range = (a2, b) => a2 + r() * (b - a2);
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.shuffle = (arr) => { const o = arr.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
    return r;
  };

  // ---- games ----
  // G = the rotation order from the design doc; only games that have been built (registered in BS.games) take part.
  E.ORDER = ['tap', 'odd', 'truefalse', 'memory', 'reflex', 'picture', 'shade', 'match', 'maze', 'balance'];
  E.NAMES = { tap: 'Tap in Sequence', odd: 'Odd One Out', memory: 'Memory Grid', match: 'Match the Items', shade: 'Colour Shade', truefalse: 'Is This Correct?', reflex: 'Reflex', balance: 'Balance Logic', picture: 'Match the Picture', maze: 'Maze' };
  E.available = function () { const g = BS.games || {}; const a = E.ORDER.filter((id) => g[id]); return a.length ? a : ['tap']; };
  E.ZONES = ['Sunrise', 'Meadow', 'Harbour', 'Forest', 'Dunes', 'Canyon', 'Glacier', 'Old Town', 'Night Sky', 'Summit'];
  E.MAX_LEVEL = 100;

  E.levelInfo = function (n) {
    n = Math.max(1, Math.min(E.MAX_LEVEL, n | 0));
    const z = Math.floor((n - 1) / 10), p = (n - 1) % 10, boss = p === 9;
    const av = E.available();
    const game = av[(p + 3 * z) % av.length];
    let d = z + p / 10; if (n <= 2) d = Math.min(d, 0.3);
    const rounds = (n <= 30 ? 3 : n <= 70 ? 4 : 5) + (boss ? 1 : 0);
    return { n, zone: z, pos: p, zoneName: E.ZONES[z], boss, game, name: E.NAMES[game], rounds, d };
  };
  /** Difficulty of one round: rises inside the level (round 1 gentle, last round hardest). */
  E.roundD = (info, r) => Math.min(9.9, info.d + 0.15 * r);
  E.roundSeed = (info, r, salt) => E.hash('lv' + info.n + ':' + r + ':' + (salt || ''));

  // ---- scoring ----
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /** One round result {ok, right, wrong, ms, limitMs, skipped} -> {acc, speed} (both 0..1). */
  E.roundScore = function (r) {
    if (!r || r.skipped || !r.ok) return { acc: r && r.skipped ? 0 : clamp((r && r.right || 0) / Math.max(1, (r && (r.right + r.wrong)) || 1), 0, 1) * 0.4, speed: 0 };
    const acc = r.right / Math.max(1, r.right + r.wrong);
    const t = clamp(r.ms / Math.max(1, r.limitMs), 0, 1);
    const speed = t <= 0.35 ? 1 : t >= 0.95 ? 0 : 1 - (t - 0.35) / 0.6;
    return { acc, speed };
  };
  E.levelScore = function (rounds, brainsUsed) {
    if (!rounds.length) return 0;
    let a = 0, s = 0;
    rounds.forEach((r) => { const x = E.roundScore(r); a += x.acc; s += x.speed; });
    a /= rounds.length; s /= rounds.length;
    return clamp(Math.round(60 * a + 40 * s - 5 * (brainsUsed || 0)), 0, 100);
  };
  E.starsFor = (score) => (score >= 95 ? 5 : score >= 85 ? 4 : score >= 70 ? 3 : score >= 50 ? 2 : 1);
  E.nextStarAt = (stars) => [0, 50, 70, 85, 95, 101][clamp(stars, 1, 5)];

  // ---- ranks / xp ----
  E.RANKS = ['Rookie', 'Sparker', 'Thinker', 'Puzzler', 'Strategist', 'Tactician', 'Sage', 'Mastermind', 'Genius', 'Legend'];
  E.RANK_AT = [0, 40, 120, 260, 450, 700, 1000, 1400, 1900, 2500];
  E.rank = function (xp) {
    let i = 0; while (i + 1 < E.RANK_AT.length && xp >= E.RANK_AT[i + 1]) i++;
    const lo = E.RANK_AT[i], hi = E.RANK_AT[i + 1] == null ? lo : E.RANK_AT[i + 1];
    return { i, name: E.RANKS[i], lo, hi, frac: hi === lo ? 1 : (xp - lo) / (hi - lo) };
  };

  // ---- days (IST) / daily challenge / streak ----
  const IST = 5.5 * 3600 * 1000;
  E.dayKey = (t) => new Date((t == null ? Date.now() : t) + IST).toISOString().slice(0, 10);
  E.dayNum = (key) => Math.floor(Date.parse(key + 'T00:00:00Z') / 86400000);
  E.dailyGames = function (day, level) {
    const av = E.available(), r = E.rng('daily:' + day), pool = r.shuffle(av);
    const list = pool.slice(0, Math.min(3, pool.length));
    const d = clamp((Math.max(1, level | 0) - 1) / 11, 0, 8);
    return list.map((game, i) => ({ game, d: Math.min(9.9, d + i * 0.2), seed: E.hash('daily:' + day + ':' + game) }));
  };
  /** Streak after doing one daily game on `day`. Returns { n, used (freezes spent), reward }. Pure: caller applies. */
  E.streakAfter = function (st, day) {
    if (st.last === day) return { n: st.n, used: 0, reward: 0, same: true };
    let n = 1, used = 0;
    if (st.last) {
      const gap = E.dayNum(day) - E.dayNum(st.last);
      if (gap === 1) n = st.n + 1;
      else if (gap > 1 && (st.freezes | 0) >= gap - 1) { n = st.n + 1; used = gap - 1; }
    }
    const reward = { 3: 2, 7: 4, 14: 6, 30: 10 }[n] || 0;
    return { n, used, reward };
  };

  /** Bonus chest: seeded by clear count, never twice in a row. */
  E.chest = function (clears, lastChest) {
    if (lastChest === clears - 1) return 0;
    const r = E.rng('chest:' + clears);
    return r() < 0.2 ? 1 + r.int(3) : 0;
  };

  BS.engine = E;
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
