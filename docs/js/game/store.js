/* BrainSkillz: progress store (local-first) + optional sync with the server (/api/game/*) + small helpers (spring, DOM). */
(function () {
  const BS = (window.BS = window.BS || {});
  const E = BS.engine;

  // ---- spring easing: stiffness 260, damping 24 -> CSS linear() ----
  function springPoints(k, c, n) {
    const w0 = Math.sqrt(k), z = c / (2 * w0), pts = [];
    let T = 1.2;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * T; let v;
      if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); v = 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
      else v = 1 - Math.exp(-w0 * t) * (1 + w0 * t);
      pts.push(v);
    }
    pts[n] = 1; return pts;
  }
  BS.SPRING = 'linear(' + springPoints(260, 24, 28).map((v) => +v.toFixed(4)).join(', ') + ')';
  BS.SPRING_FALLBACK = 'cubic-bezier(.3, 1.35, .5, 1)';
  const supportsLinear = !!(window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)'));
  /** Animate with the house spring. keyframes as for Element.animate; ms defaults to 320. */
  BS.anim = function (el, kf, ms, opts) {
    if (!el || !el.animate) return null;
    try { return el.animate(kf, Object.assign({ duration: ms || 320, easing: supportsLinear ? BS.SPRING : BS.SPRING_FALLBACK, fill: 'both' }, opts || {})); } catch (e) { return null; }
  };
  BS.reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  BS.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  BS.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((c) => { if (c == null || c === false) return; el.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return el;
  };

  // ---- state ----
  const KEY = 'bs.v1';
  const fresh = () => ({
    v: 1, brains: 5, xp: 0, clears: 0, lastChest: -9, name: '',
    stars: {}, best: {}, bestMs: {},
    streak: { n: 0, last: '', best: 0, freezes: 0 }, dailyDone: {}, daily: { day: '', done: [] },
    wallet_upd: 0, rankSeen: 0, matchWon: [], settings: { sfx: true, music: false, haptics: true, colorblind: false }, intro: {},
  });
  let st = fresh(), listeners = [];
  try { const raw = localStorage.getItem(KEY); if (raw) st = Object.assign(fresh(), JSON.parse(raw)); st.settings = Object.assign(fresh().settings, st.settings); st.daily = Object.assign(fresh().daily, st.daily); st.intro = Object.assign({}, st.intro); st.streak = Object.assign(fresh().streak, st.streak); } catch (e) { /* new */ }
  let saveT = 0, gone = false;                       // gone: logged out, nothing may be written back before the reload
  function save() { clearTimeout(saveT); saveT = setTimeout(() => { if (gone) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* full */ } }, 80); }
  const store = (BS.store = {
    get: () => st,
    /** mutate inside fn(st); wallet=true marks money/streak fields as just changed (last writer wins on sync) */
    set(fn, wallet) { fn(st); if (wallet) st.wallet_upd = Date.now(); save(); listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); sync.queue(); },
    on(f) { listeners.push(f); },
    reset() { st = fresh(); save(); listeners.forEach((f) => f()); },
    flush() { clearTimeout(saveT); if (gone) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } },
    /** Log out: remove this device's copy of the progress. */
    forget() { gone = true; clearTimeout(saveT); clearTimeout(sync.timer); st = fresh(); try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } },
  });
  /** highest level the player may open (next after the last cleared) */
  store.unlocked = () => { let m = 0; for (const k in st.stars) if (st.stars[k] > 0) m = Math.max(m, +k); return Math.min(E.MAX_LEVEL, m + 1); };
  store.totalStars = () => Object.values(st.stars).reduce((a, b) => a + b, 0);
  /** A level is open when enough stars were won, or it was played before. */
  store.isOpen = (n) => n >= 1 && n <= E.MAX_LEVEL && (E.need(n) <= store.totalStars() || (st.stars[n] || 0) > 0);
  store.cleared = () => Object.values(st.stars).filter((x) => x > 0).length;
  store.addBrains = (n) => store.set((s) => { s.brains = Math.max(0, s.brains + n); }, true);
  store.addXp = (n) => store.set((s) => { s.xp += n; });

  // ---- merge (same rules as server/game.js) ----
  BS.mergeState = function (a, b) {
    const o = JSON.parse(JSON.stringify(a));
    for (const k in b.stars || {}) {
      const bs = b.stars[k] || 0, as = o.stars[k] || 0;
      if (bs > as || (bs === as && (b.best[k] || 0) > (o.best[k] || 0))) { o.stars[k] = bs; o.best[k] = b.best[k] || 0; o.bestMs[k] = (b.bestMs || {})[k] || 0; }
    }
    o.xp = Math.max(o.xp || 0, b.xp || 0); o.clears = Math.max(o.clears || 0, b.clears || 0);
    for (const d in b.dailyDone || {}) o.dailyDone[d] = Math.max(o.dailyDone[d] || 0, b.dailyDone[d]);
    if ((b.wallet_upd || 0) > (o.wallet_upd || 0)) { o.brains = b.brains; o.wallet_upd = b.wallet_upd; o.streak = Object.assign({}, b.streak); o.lastChest = b.lastChest; }
    o.streak.best = Math.max((a.streak && a.streak.best) || 0, (b.streak && b.streak.best) || 0, o.streak.n || 0);
    return o;
  };

  // ---- sync (optional: only when signed in) ----
  const MC = () => window.MC;
  const sync = (BS.sync = {
    state: 'off',                                 // off | idle | busy | err
    signedIn: () => !!(MC() && MC().api && MC().api.token && MC().S && MC().S.uid),
    timer: 0,
    queue() { if (!sync.signedIn()) return; clearTimeout(sync.timer); sync.timer = setTimeout(() => sync.run(), 2500); },
    async post(path, body) {
      const api = MC().api; const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000);
      try {
        const r = await fetch(api.base() + '/api/game/' + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token: api.token }, body || {})), signal: ctl.signal });
        const j = await r.json(); if (!j.ok) { const e = new Error(j.error || 'error'); e.code = j.error; throw e; } return j;
      } finally { clearTimeout(to); }
    },
    async run() {
      if (!sync.signedIn() || sync.state === 'busy') return false;
      sync.state = 'busy';
      try {
        const snap = JSON.parse(JSON.stringify(st)); delete snap.settings; delete snap.intro;
        const j = await sync.post('sync', { state: snap });
        const merged = BS.mergeState(st, j.state);
        merged.settings = st.settings; merged.intro = st.intro; merged.name = st.name; merged.rankSeen = Math.max(st.rankSeen || 0, merged.rankSeen || 0);
        st = merged; save(); listeners.forEach((f) => f());
        sync.state = 'idle'; return true;
      } catch (e) { sync.state = 'err'; return false; }
    },
  });
  window.addEventListener('online', () => sync.queue());
  window.addEventListener('pagehide', () => store.flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
})();
