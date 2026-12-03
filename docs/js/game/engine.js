/* BrainSkillz: level engine. Pure functions only (no DOM), so a bot / Node test can use them too.
 * Levels are generated from seeds; the level number decides the game, its variant, difficulty and the stars needed to open it. */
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

  // ---- games: rounds per level ----
  E.ROUNDS = {
    odd: 4, order: 2, pairs: 2, truefalse: 4, stroop: 3, sequence: 3, aquarium: 3, stopball: 2, countpics: 2, shade: 5,
    picmem: 3, shell: 5, bulbs: 2, shadeorder: 2, colormem: 3, swipebars: 2, maths: 3, sounds: 3, days: 3, faces: 3,
    countdots: 3, wheels: 5, allblack: 3, slide: 2, lines: 4, triangles: 4, vibe: 3, fruit: 3, swipeshape: 4,
  };
  E.NAMES = {
    odd: 'Odd Character', order: 'Number Order', pairs: 'Card Pairs', truefalse: 'True or False', stroop: 'Colour Button', sequence: 'Card Order',
    aquarium: 'Aquarium', stopball: 'Stop the Ball', countpics: 'Count the Pictures', shade: 'Lighter Tile', picmem: 'Picture Memory', shell: 'Follow the Donut',
    bulbs: 'Light Bulbs', shadeorder: 'Order the Shades', colormem: 'Colour Memory', swipebars: 'Swipe the Bars', maths: 'Quick Maths', sounds: 'Sound Check',
    days: 'Day Logic', faces: 'Sad Faces', countdots: 'Count Up', wheels: 'Fastest Wheel', allblack: 'All Black', slide: 'Slide Puzzle', lines: 'Longest Line',
    triangles: 'Size Hunt', vibe: 'Count the Buzz', fruit: 'Heaviest Fruit', swipeshape: 'Shape Swipe',
  };
  E.ORDER = Object.keys(E.ROUNDS);

  /* 'game' or 'game:variant'. Levels 1-35 follow the researched order; later levels mix the same games at higher difficulty. */
  const FIRST = ['odd', 'order', 'pairs', 'truefalse', 'stroop', 'sequence', 'aquarium', 'stopball', 'countpics', 'shade',
    'picmem', 'shell', 'bulbs', 'shadeorder', 'colormem', 'swipebars', 'maths', 'sounds', 'days', 'faces',
    'order:odd', 'swipeshape', 'countdots', 'wheels', 'fruit', 'allblack', 'vibe', 'slide', 'stroop', 'shade',
    'lines', 'sequence', 'maths', 'pairs', 'triangles'];
  const LATER = ['odd', 'bulbs', 'aquarium', 'wheels', 'order', 'picmem', 'countdots:stripes', 'swipebars', 'shell', 'truefalse', 'faces', 'colormem', 'vibe',
    'stopball', 'days', 'allblack', 'lines', 'shadeorder', 'countpics', 'fruit', 'slide', 'sounds', 'swipeshape', 'triangles'];
  const FIXED = { 41: 'vibe', 48: 'countdots:stripes', 62: 'triangles:square', 74: 'order:months', 90: 'fruit' };
  E.MAX_LEVEL = 100;
  const TABLE = [];
  (function () {
    let j = 0;
    for (let n = 1; n <= E.MAX_LEVEL; n++) TABLE[n] = n <= FIRST.length ? FIRST[n - 1] : FIXED[n] || LATER[j++ % LATER.length];
  })();

  /** Total stars needed before level n opens. */
  const NEED = [0, 0, 0, 0, 1, 2, 6, 9, 14, 17, 20, 24, 28, 32, 36, 39, 43, 47, 51, 55, 59, 64, 68, 72, 76, 80, 84, 88, 93];
  E.need = (n) => (n < NEED.length ? NEED[Math.max(0, n)] : Math.floor(93 + (n - 28) * 4.68));
  E.totalPossible = E.MAX_LEVEL * 5;

  E.levelInfo = function (n) {
    n = Math.max(1, Math.min(E.MAX_LEVEL, n | 0));
    const [game, variant] = TABLE[n].split(':');
    let seen = 0; for (let k = 1; k < n; k++) if (TABLE[k].split(':')[0] === game) seen++;
    const d = Math.min(9, seen * 2.2 + n / 40);
    return { n, game, variant: variant || '', name: E.NAMES[game], rounds: E.ROUNDS[game], d, need: E.need(n) };
  };
  /** Difficulty of one round: rises inside the level (round 1 gentle, last round hardest). */
  E.roundD = (info, r) => Math.min(9.9, info.d + 0.25 * r);
  E.roundSeed = (info, r, salt) => E.hash('lv' + info.n + ':' + r + ':' + (salt || ''));

  // ---- scoring ----
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /** One round result {ok, right, wrong, ms, limitMs, skipped, q} -> {acc, speed} (both 0..1). q = quality for estimate games. */
  E.roundScore = function (r) {
    if (!r || r.skipped || !r.ok) return { acc: r && r.skipped ? 0 : clamp((r && r.right || 0) / Math.max(1, (r && (r.right + r.wrong)) || 1), 0, 1) * 0.4, speed: 0 };
    const acc = r.q != null ? clamp(r.q, 0, 1) : (r.right + r.wrong ? r.right / (r.right + r.wrong) : 1);
    const t = clamp(r.ms / Math.max(1, r.limitMs), 0, 1);
    const speed = t <= 0.35 ? 1 : t >= 0.95 ? 0 : 1 - (t - 0.35) / 0.6;
    return { acc, speed };
  };
  E.levelScore = function (rounds, helps) {
    if (!rounds.length) return 0;
    let a = 0, s = 0;
    rounds.forEach((r) => { const x = E.roundScore(r); a += x.acc; s += x.speed; });
    a /= rounds.length; s /= rounds.length;
    return clamp(Math.round(60 * a + 40 * s - 8 * (helps || 0)), 0, 100);
  };
  E.starsFor = (score) => (score >= 95 ? 5 : score >= 85 ? 4 : score >= 70 ? 3 : score >= 50 ? 2 : 1);
  E.nextStarAt = (stars) => [0, 50, 70, 85, 95, 101][clamp(stars, 1, 5)];

  // ---- brain costs ----
  E.COST = { retry: 2, pass: 4, perfect: 20 };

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
    const r = E.rng('daily:' + day), pool = r.shuffle(E.ORDER);
    const d = clamp((Math.max(1, level | 0) - 1) / 11, 0, 8);
    return pool.slice(0, 3).map((game, i) => ({ game, d: Math.min(9.9, d + i * 0.2), seed: E.hash('daily:' + day + ':' + game) }));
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
