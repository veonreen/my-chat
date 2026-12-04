/* BrainSkillz: playing a level. Round card ("LEVEL N" / "CONGRATS!") -> game with a thin time bar -> next card ... -> results,
 * or the "Oops" screen on a mistake. Also the daily challenge, 1v1 matches and the level thumbnails for the carousel.
 * Mini-games register in BS.games[id] (see games/common.js). */
(function () {
  const BS = (window.BS = window.BS || {});
  BS.games = BS.games || {};
  const E = BS.engine, h = BS.h, store = BS.store, A = () => BS.audio, art = () => BS.art;
  const P = (BS.play = { last: null });
  let cur = null;                       // the session being played
  let pausedN = 0;
  BS.paused = () => pausedN > 0;
  P.active = () => !!cur;
  const root = () => document.getElementById('game');
  const wait = (ms) => BS.sleep(BS.autoBot ? 0 : ms);

  // ---------- sessions ----------
  function levelSession(n, salt, kind) {
    const info = E.levelInfo(n);
    const rounds = [];
    for (let r = 0; r < info.rounds; r++) rounds.push({ game: info.game, variant: info.variant, d: E.roundD(info, r), seed: E.roundSeed(info, r, salt), i: r, of: info.rounds });
    return { kind: kind || 'level', n: info.n, info, title: 'LEVEL ' + info.n, rounds };
  }
  P.levelSession = levelSession;
  function dailySession() {
    const day = E.dayKey(), list = E.dailyGames(day, bestLevel());
    return { kind: 'daily', n: 0, day, title: 'DAILY', rounds: list.map((x) => ({ game: x.game, variant: '', d: x.d, seed: x.seed, i: 0, of: E.ROUNDS[x.game] })) };
  }
  const bestLevel = () => store.cleared() + 1;
  P.startLevel = (n) => begin(levelSession(n));
  P.startDaily = () => begin(dailySession());
  /** Drop whatever is on screen at once, without asking and without saving anything. */
  P.reset = function () {
    if (cur) {
      const s = cur, c = s.c;
      s.dropped = true; s.aborted = true;
      if (c.cancel) c.cancel({ aborted: true });
      if (c.card) c.card.cancel();
      teardown(c);
    }
    if (P.leaveResults) P.leaveResults();
  };
  /** The way out of the private area (stealth.js): the "Continue" level, already in round 2 or 3 with the clock running and part of
   *  it done, as if somebody had been playing all along. A "cover" session saves NOTHING: no stars, Brains, streak or match, no loss. */
  P.startMidway = function () {
    try {
      P.reset();
      BS.ui.closeAll();
      const n = BS.ui.continueLevel();
      const s = levelSession(n, 'x:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), 'cover');
      s.from = Math.min(s.rounds.length - 1, 1 + (Math.random() < 0.5 ? 0 : 1));
      s.midway = { time: 0.16 + Math.random() * 0.14, done: 0.3 + Math.random() * 0.25 };
      BS.ui.show('levels', n);                // what Back leads to
      begin(s);
    } catch (e) { console.error(e); BS.ui.show('home'); }
  };
  P.startMatch = (n, seed, onDone) => { const s = levelSession(n, 'm:' + seed, 'match'); s.onDone = onDone; s.title = 'LEVEL ' + n; begin(s); };
  P.abort = () => { if (cur && cur.abort) cur.abort(); };

  const planOf = (rd) => {
    const G = BS.games[rd.game];
    return G.plan(E.rng('plan:' + rd.seed), rd.d, rd.i, rd.of, rd.variant);
  };

  // ---------- thumbnails (the little picture of each level on the carousel) ----------
  const thumbs = {};
  /** Fills `host` (360 x 593, scaled by CSS) with a still picture of level n. host must already be on the page. */
  P.thumb = function (n, host) {
    if (thumbs[n]) { host.innerHTML = thumbs[n]; return; }
    const s = levelSession(n), rd = s.rounds[0], G = BS.games[rd.game];
    let ctl = null;
    try {
      const spec = planOf(rd);
      host.classList.toggle('bubbles', spec.bg === 'bubbles');
      if (spec.introBg) host.style.background = spec.introBg;
      const noop = () => {};
      ctl = G.mount({ body: host, title: s.title, spec, d: rd.d, round: 0, rounds: s.rounds.length, rng: E.rng(rd.seed), preview: true, t: (ms) => ms, start: noop, done: noop, right: noop, wrong: noop, fail: noop, progress: noop, time: noop, paused: () => true });
      const html = host.innerHTML;
      ctl.destroy(); ctl = null;
      host.innerHTML = html; thumbs[n] = html;
    } catch (e) { console.error(e); if (ctl) ctl.destroy(); }
  };

  // ---------- the flow ----------
  async function begin(session) {
    if (cur) return;
    cur = session; session.aborted = false; pausedN = 0;
    BS.ui.closeAll();
    const view = h('div', { class: 'g-play', 'data-screen': 'play' });
    const timer = h('i', { class: 'g-timer' });
    const stage = h('div', { class: 'g-stage' });
    view.append(stage, timer);
    root().insertBefore(view, BS.ui.layer());
    const c = { view, stage, timer, ctl: null, raf: 0, cancel: null, pauseDlg: null };
    session.c = c;
    session.abort = () => { session.aborted = true; if (c.cancel) c.cancel({ aborted: true }); };
    BS.ui.arm();
    try {
      const out = await runSession(session, c);
      if (session.dropped) return;                  // P.reset() has already cleared it away
      if (session.restartAll) { teardown(c); return begin(session.kind === 'daily' ? dailySession() : Object.assign(levelSession(session.n, session.salt, session.kind), { onDone: session.onDone })); }
      if (out && out.aborted) { teardown(c); BS.ui.show(parentOf(session), session.n); return; }
      c.view.remove(); cur = null;
      showResults(session, out);
    } catch (e) { if (session.dropped) return; console.error(e); teardown(c); BS.ui.show('home'); }
  }
  const parentOf = (s) => (s.kind === 'match' ? 'multi' : s.kind === 'daily' ? 'home' : 'levels');       // one screen back
  function teardown(c) {
    if (c.ctl) { try { c.ctl.destroy(); } catch (e) { /* ignore */ } c.ctl = null; }
    cancelAnimationFrame(c.raf); c.view.remove(); cur = null; pausedN = 0;
    BS.ui.refresh();
  }

  // ---------- pause (device back button, Escape, or coming back to the app) ----------
  P.pause = function () {
    if (!cur || cur.c.pauseDlg || cur.c.card) return false;
    const s = cur, c = s.c;
    pausedN++;
    let choice = null;
    const mk = (label, act, v) => h('button', { class: 'g-dbtn', 'data-act': act, onclick: () => { choice = v; dlg.close(); } }, label);
    const dlg = BS.ui.dialog({ title: 'Game Paused', kind: 'pause', body: [mk('Resume', 'resume', null), s.kind === 'match' ? null : mk('Restart', 'restart', 'restart'), mk('Main menu', 'leave', 'leave')], onClose: () => {
      pausedN = Math.max(0, pausedN - 1); c.pauseDlg = null;
      if (choice === 'leave') s.abort();
      else if (choice === 'restart') { s.restartAll = true; s.abort(); }
    } });
    c.pauseDlg = dlg;
    return true;
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && cur && cur.kind !== 'cover' && !BS.autoBot) P.pause(); });
  /** Back button while a level is on screen: one screen back, to the level list (daily: home, 1v1: multiplayer). An open dialog
   *  (the pause box too) has already been closed by BS.ui.back before this is reached. */
  P.back = function () {
    if (!cur) return false;
    const s = cur;
    s.abort(); if (s.c.card) s.c.card.cancel();
    return true;
  };

  // ---------- the round card ----------
  const PRAISE = ['CONGRATS!', 'You are good!', 'Nice one!', 'Keep going!'];
  function card(session, c, i, spec, note) {
    return new Promise((res) => {
      if (session.aborted) { res(false); return; }
      if (BS.autoBot) { res(true); return; }
      const rd = session.rounds[i];
      const title = i === 0 ? session.title : PRAISE[(i - 1) % PRAISE.length];
      const el = h('button', { class: 'g-card-screen' + (spec.introBg ? ' tinted' : ''), 'data-screen': 'round', 'aria-label': 'Tap to continue', style: spec.introBg ? { background: spec.introBg } : {} },
        h('span', { class: 'g-at g-h1', style: { top: '24.4%' } }, title),
        note ? h('span', { class: 'g-at g-note', style: { top: '37%' } }, note) : null,
        h('span', { class: 'g-at g-say', style: { top: '50%' } }, spec.say),
        spec.hint ? h('span', { class: 'g-at g-hint', style: { top: '83%' } }, spec.hint) : null,
        h('span', { class: 'g-at g-tapc', style: { top: '91%' } }, 'Tap to continue'),
        h('span', { class: 'g-at g-roundof', style: { top: '96%' } }, session.kind === 'daily' ? 'Game ' + (i + 1) + ' of ' + session.rounds.length : 'Round ' + (i + 1) + ' of ' + rd.of));
      c.view.append(el);
      if (!BS.reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
      let gone = false;
      const out = (ok) => {
        if (gone) return; gone = true; c.card = null;
        if (!ok) { el.remove(); res(false); return; }
        A().unlock(); A().sfx('swoosh'); A().haptic(6);
        if (BS.reduced()) { el.remove(); res(true); return; }
        el.classList.add('leaving');
        el.querySelectorAll('.g-at').forEach((x) => x.animate([{ transform: 'translateY(-50%) scale(1)', opacity: 1 }, { transform: 'translateY(-50%) scale(5)', opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }));
        el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 320, fill: 'forwards' });
        setTimeout(() => { el.remove(); }, 330);
        setTimeout(() => res(true), 200);
      };
      c.card = { cancel: () => out(false) };
      el.addEventListener('click', () => out(true));
      setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 50);
    });
  }

  async function runSession(session, c) {
    const results = [], sum = { helps: 0, fails: 0, perfect: false };
    let i = 0, note = '', mid = session.midway || null;
    if (mid) for (i = 0; i < session.from; i++) { const ms = Math.round(planOf(session.rounds[i]).limit * 1000); results[i] = { ok: true, right: 1, wrong: 0, ms: ms * 0.5, limitMs: ms }; }
    while (i < session.rounds.length) {
      const rd = session.rounds[i], spec = planOf(rd);
      const go = mid ? true : await card(session, c, i, spec, note);     // dropped into a round: no card, no waiting
      if (!go || session.aborted) return { aborted: true };
      note = '';
      const from = mid; mid = null;
      const r = await playRound(session, i, c, spec, from);
      if (r.aborted || session.aborted) return { aborted: true };
      if (r.ok) {
        results[i] = r; i++; note = r.note || '';
        if (session.kind === 'daily') BS.progress.dailyRound(session);
        await wait(430); if (session.aborted) return { aborted: true }; c.stage.replaceChildren(); continue;
      }
      sum.fails++;
      const choice = await failScreen(session, r, c, i, spec);
      c.stage.replaceChildren(); c.timer.style.transform = 'scaleX(0)';
      if (choice === 'abort' || session.aborted) return { aborted: true };
      if (choice === 'retry' && store.get().brains >= E.COST.retry) { store.addBrains(-E.COST.retry); sum.helps++; }
      else if (choice === 'pass' && store.get().brains >= E.COST.pass) { store.addBrains(-E.COST.pass); sum.helps++; results[i] = { skipped: true, ok: false, right: 0, wrong: 0, ms: 0, limitMs: 1 }; i++; }
      else if (choice === 'perfect' && store.get().brains >= E.COST.perfect) { store.addBrains(-E.COST.perfect); sum.perfect = true; break; }
      else if (choice === 'daily-skip') { i++; }
      else { results.length = 0; i = 0; sum.helps = 0; }
    }
    return Object.assign({ results: results.filter(Boolean) }, sum);
  }

  // ---------- one round ----------
  function playRound(session, idx, c, spec, mid) {
    return new Promise((resolve) => {
      const rd = session.rounds[idx], G = BS.games[rd.game];
      const body = h('div', { class: 'g-body' + (spec.bg === 'bubbles' ? ' bubbles' : ''), 'data-game': rd.game });
      if (spec.introBg) body.style.background = spec.introBg;
      c.stage.replaceChildren(body);
      c.timer.style.transform = 'scaleX(0)'; c.timer.classList.remove('low');
      const limitMs = Math.round(spec.limit * 1000);
      const R = { right: 0, wrong: 0, progress: 0 };
      let started = false, elapsed = 0, last = 0, over = false, ctl = null, own = null;
      const end = (res) => { if (over) return; over = true; cancelAnimationFrame(c.raf); c.cancel = null; resolve(res); };
      const result = (ok, extra) => Object.assign({ ok, right: R.right, wrong: R.wrong, ms: Math.round(own ? own.ms : elapsed), limitMs: own ? own.limit : limitMs, progress: R.progress }, extra || {});
      c.cancel = (x) => { end(x); };
      let settled = false;                                   // the outcome is decided; only the little pause before leaving remains
      const freeze = () => { settled = true; cancelAnimationFrame(c.raf); if (ctl && ctl.freeze) ctl.freeze(); };
      const lose = (reason, tip, delay) => { if (over || settled) return; freeze(); setTimeout(() => end(result(false, { reason, tip })), BS.autoBot ? 0 : delay); };
      const frame = (now) => {
        c.raf = requestAnimationFrame(frame);
        const dt = Math.min(100, now - (last || now)); last = now;
        if (!started || settled || pausedN > 0 || (document.hidden && !BS.autoBot) || BS.manualClock) return;
        elapsed += dt;
        const frac = Math.min(1, elapsed / limitMs);
        c.timer.style.transform = 'scaleX(' + frac.toFixed(4) + ')';
        if (frac > 0.8) c.timer.classList.add('low');
        if (frac >= 1 && !BS.autoBot) { A().sfx('fail'); A().haptic([30, 40]); lose('Time is up! Try to be faster', null, 450); }
      };
      const ctx = {
        body, spec, title: session.title, d: rd.d, round: idx, rounds: rd.of, rng: E.rng(rd.seed), preview: false, mid: !!mid,
        t: (ms) => (BS.autoBot ? ms * 0.08 : ms),
        start: () => { if (!started) { started = true; last = performance.now(); } },
        paused: () => pausedN > 0 || (document.hidden && !BS.autoBot),
        right: (el, quiet) => { R.right++; if (!quiet) { A().sfx('good'); A().haptic(10); } if (el && el.animate && !BS.autoBot) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 240, composite: 'add' }); },
        wrong: (el, reason, tip) => { if (over || settled) return; R.wrong++; A().sfx('x'); A().haptic([60, 40, 60]); xmark(c, body, el); lose(reason, tip, 900); },
        fail: (reason, tip) => lose(reason, tip, 500),
        progress: (p) => { R.progress = Math.max(0, Math.min(1, p)); },
        time: (ms, limit) => { own = { ms, limit }; },
        done: (q, note) => { if (over || settled) return; freeze(); A().sfx('pass'); end(result(true, { q: q == null ? undefined : q, note })); },
      };
      try { ctl = G.mount(ctx); } catch (e) { console.error(e); end({ aborted: true }); return; }
      c.ctl = ctl;
      session.at = () => ({ round: idx, time: elapsed / limitMs, right: R.right, progress: R.progress, started });
      if (mid) {                                     // part of the round is already behind us, and the clock is running
        elapsed = limitMs * mid.time; c.timer.style.transform = 'scaleX(' + mid.time.toFixed(4) + ')';
        try { if (ctl.ahead) ctl.ahead(mid.done); } catch (e) { console.error(e); }
      }
      if (!G.manualStart || mid) ctx.start();
      last = performance.now(); c.raf = requestAnimationFrame(frame);
      if (BS.autoBot && ctl && ctl.bot) setTimeout(() => { if (!over) Promise.resolve(ctl.bot(BS.autoBot)).catch((e) => console.error(e)); }, 30);
    }).then((r) => { if (c.ctl) { try { c.ctl.destroy(); } catch (e) { /* ignore */ } c.ctl = null; } keepStill(c, r); return r; });
  }
  /** After a passed round the last picture stays for a moment (destroy() removed it). */
  function keepStill() { /* games remove their own picture; the short pause shows the clean paper */ }

  function xmark(c, body, el) {
    if (BS.autoBot) return;
    const base = c.view.getBoundingClientRect();
    let x = base.width / 2, y = base.height / 2;
    if (el && el.getBoundingClientRect) { const r = el.getBoundingClientRect(); if (r.width && r.width < base.width * 0.9 && r.height < base.height * 0.6) { x = r.left - base.left + r.width / 2; y = r.top - base.top + r.height / 2; } }
    const m = h('i', { class: 'g-xmark', style: { left: x + 'px', top: y + 'px' }, html: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 18 82 82M82 18 18 82" stroke="#FF5722" stroke-width="22" stroke-linecap="round" fill="none"/></svg>' });
    c.view.append(m);
    m.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: 0.6 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 300, fill: 'forwards' });
    body.classList.add('g-shake');
    setTimeout(() => m.remove(), 880);
  }

  // ---------- "Oops" ----------
  const CHEER = ['Come on! You can do it!', 'Don’t give up!', 'So close. One more go!', 'You have got this!'];
  function failScreen(session, r, c, idx, spec) {
    return new Promise((resolve) => {
      if (BS.autoBot) { resolve(BS.autoBot.onFail ? BS.autoBot.onFail(r) : 'restart'); return; }
      const el = h('div', { class: 'g-card-screen g-fail' + (spec && spec.bg === 'bubbles' ? ' bubbles' : ''), 'data-screen': 'fail' });
      let done = false;
      const pick = (v) => { if (done) return; done = true; c.card = null; el.remove(); resolve(v); };
      const rd = session.rounds[idx];
      const paint = () => {
        const brains = store.get().brains, lvl = session.kind === 'level';
        const canRetry = lvl && idx > 0 && brains >= E.COST.retry;          // in round 1 the free restart does the same thing
        el.replaceChildren(...[
          canRetry ? h('div', { class: 'g-at g-own', style: { top: '5%' } }, 'You own: ' + brains + ' ', h('span', { html: art().brain(30) })) : null,
          h('div', { class: 'g-at g-oops', style: { top: '24.4%' } }, 'Oops! Try again!'),
          h('div', { class: 'g-at g-say', style: { top: '49%' } }, r.reason || 'That was not right'),
          h('div', { class: 'g-at g-tip', style: { top: '70%' } }, r.tip || CHEER[(idx + (r.right || 0)) % CHEER.length]),
          h('div', { class: 'g-at g-failrow', style: { top: '78.5%' } },
            canRetry ? h('button', { class: 'g-ob g-retry', 'data-act': 'retry', onclick: () => { A().sfx('button'); pick('retry'); } }, h('span', {}, 'Retry from current round'), h('b', {}, String(E.COST.retry), h('span', { html: art().brain(20, '#fff') }))) : null,
            lvl ? h('button', { class: 'g-ob g-earn', 'data-act': 'earn', onclick: () => { A().sfx('button'); BS.ui.earn(paint); } }, h('span', { html: art().glyph('ribbon', 20) }), 'Earn Brains') : null),
          h('div', { class: 'g-at g-circles', style: { top: '88%' } },
            h('button', { class: 'g-circle o', 'data-act': 'restart', 'aria-label': 'Start the level again', html: art().glyph('replay', 24), onclick: () => { A().sfx('button'); pick('restart'); } }),
            lvl ? h('button', { class: 'g-ob g-saveme', 'data-act': 'saveme', onclick: () => { A().sfx('button'); BS.ui.saveMe(pick); } }, 'Save', h('br'), 'Me') : null,
            h('button', { class: 'g-circle o', 'data-act': 'back', 'aria-label': 'Back to the levels', html: art().glyph('left', 24), onclick: () => { A().sfx('button'); pick('abort'); } })),
          h('div', { class: 'g-at g-roundof dark', style: { top: '96%' } }, session.kind === 'daily' ? 'Game ' + (idx + 1) + ' of ' + session.rounds.length : 'Round ' + (idx + 1) + ' of ' + rd.of)].filter(Boolean));
      };
      paint();
      c.view.append(el);
      c.card = { cancel: () => pick('abort') };
      A().sfx('fail');
      if (!BS.reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      if (session.kind !== 'cover') BS.ui.tutorial('fail', 'This starts the level again from round 1. To finish a level you need to pass all of its rounds.', () => el.querySelector('[data-act=restart]'));
    });
  }

  // ---------- progress ----------
  BS.progress = {
    dailyRound(session) {
      const day = session.day, list = session.rounds.length;
      let reward = null;
      store.set((s) => {
        const n = (s.dailyDone[day] || 0) + 1; s.dailyDone[day] = Math.min(list, n);
        const sa = E.streakAfter(s.streak, day);
        if (!sa.same) {
          s.streak.n = sa.n; s.streak.last = day; s.streak.best = Math.max(s.streak.best || 0, sa.n); s.streak.freezes = Math.max(0, (s.streak.freezes || 0) - sa.used);
          if (sa.reward) { s.brains += sa.reward; reward = { streak: sa.n, brains: sa.reward }; }
        }
        if (s.dailyDone[day] >= list && s.daily.rewarded !== day) { s.daily.rewarded = day; s.brains += 3; s.xp += 20; reward = Object.assign(reward || {}, { daily: true }); }
        s.xp += 4;
      }, true);
      if (reward && reward.streak) BS.toast(reward.streak + ' day streak. +' + reward.brains + ' Brains.', 3000);
      return reward;
    },
    level(session, out) {
      const n = session.n, st = store.get();
      const score = out.perfect ? 100 : E.levelScore(out.results, out.helps), stars = out.perfect ? 5 : E.starsFor(score);
      const prev = st.stars[n] || 0, newStars = Math.max(0, stars - prev), totalBefore = store.totalStars();
      const perfect = out.results.filter((r) => r.ok && r.wrong === 0).length;
      const ms = out.results.reduce((a, r) => a + (r.ms || 0), 0);
      let chest = 0; const xpGain = newStars * 10 + (prev ? 0 : perfect * 5);
      store.set((s) => {
        if (stars > (s.stars[n] || 0)) s.stars[n] = stars;
        if (score > (s.best[n] || 0)) { s.best[n] = score; s.bestMs[n] = ms; }
        s.brains += newStars; s.xp += xpGain;
        if (!prev) s.clears = (s.clears || 0) + 1;
        chest = E.chest(s.clears || 0, s.lastChest); if (chest) { s.lastChest = s.clears; s.brains += chest; }
      }, true);
      const total = store.totalStars(), unlocked = [];
      for (let k = 1; k <= E.MAX_LEVEL; k++) if (E.need(k) > totalBefore && E.need(k) <= total && !store.get().stars[k]) unlocked.push(k);
      return { score, stars, prev, newStars, xpGain, chest, ms, first: !prev, unlocked };
    },
  };

  // ---------- results ----------
  const MEMORY = ['pairs', 'sequence', 'picmem', 'shell', 'colormem', 'countpics', 'sounds'];
  const EYES = ['odd', 'shade', 'wheels', 'lines', 'triangles', 'faces', 'countdots', 'aquarium', 'shadeorder'];
  const LOGIC = ['truefalse', 'maths', 'days', 'slide', 'fruit', 'bulbs'];
  function praise(game, stars) {
    if (stars < 4) return 'Answer faster to win more stars!';
    return MEMORY.includes(game) ? 'What a memory you have!' : EYES.includes(game) ? 'You have sharp eyes!' : LOGIC.includes(game) ? 'Brilliant logic!' : 'Lightning reflexes!';
  }
  async function showResults(session, out) {
    let res;
    const daily = session.kind === 'daily', match = session.kind === 'match';
    if (daily) {
      const okN = out.results.filter((r) => r.ok).length;
      res = { daily: true, okN, total: session.rounds.length, stars: okN, newStars: 0 };
    } else if (session.kind === 'cover') {                        // looks like any results screen; nothing is written anywhere
      const score = E.levelScore(out.results, out.helps), stars = E.starsFor(score);
      res = { score, stars, prev: stars, newStars: 0, xpGain: 0, chest: 0, unlocked: [], cover: true };
    } else if (match) {
      const score = E.levelScore(out.results, out.helps), ms = Math.max(2600, out.results.reduce((a, r) => a + (r.ms || 0), 0));
      res = { score, stars: E.starsFor(score), match: true, ms, newStars: 0 };
      if (session.onDone) { try { res.submit = session.onDone({ score, ms }); } catch (e) { /* ignore */ } }
    } else res = BS.progress.level(session, out);
    P.last = { session: { kind: session.kind, n: session.n }, out, res };

    const slots = daily ? res.total : 5;
    const stars = h('div', { class: 'g-bigstars', 'aria-label': res.stars + ' stars' }, Array.from({ length: slots }, () => h('span', { class: 'g-bstar', html: art().star(false) })));
    const gain = h('b', { 'data-gain': '' }, '+0');
    const lines = h('div', { class: 'g-at g-unlocks', style: { top: '85.4%' } });
    const nextN = !daily && !match && session.n < E.MAX_LEVEL ? session.n + 1 : 0;
    const el = h('div', { class: 'g-card-screen g-results', 'data-screen': 'results', 'data-score': daily ? '' : String(res.score) },
      h('div', { class: 'g-at g-h1', style: { top: '20.8%' } }, daily ? 'DAILY CHALLENGE' : session.title),
      h('div', { class: 'g-at g-congrats', style: { top: '25.4%' } }, daily && !res.okN ? 'TRY TOMORROW!' : 'CONGRATS!'),
      h('div', { class: 'g-at g-starline', style: { top: '31.8%' } }, stars),
      match ? null : h('div', { class: 'g-at g-gain', style: { top: '41%' } }, gain, h('span', { html: art().brain(58) })),
      h('div', { class: 'g-at g-say g-msg', style: { top: '63.8%' } }, daily ? res.okN + ' of ' + res.total + ' games done' : match ? 'Sending your score…' : praise(session.rounds[0].game, res.stars)),
      lines,
      h('div', { class: 'g-at g-resrow', style: { top: '95.5%' } },
        daily || match ? h('span', { class: 'g-circle ghost' }) : h('button', { class: 'g-circle o', 'data-act': 'replay', 'aria-label': 'Play again', html: art().glyph('replay', 24), onclick: () => leave(() => P.startLevel(session.n)) }),
        h('button', { class: 'g-ob g-share', 'data-act': 'share', onclick: () => { A().sfx('button'); BS.ui.share(daily ? 'I finished today’s BrainSkillz challenge!' : 'I got ' + res.stars + ' stars on level ' + session.n + ' in BrainSkillz!'); } }, h('span', { html: art().glyph('share', 18) }), 'Share'),
        h('button', { class: 'g-circle o', 'data-act': 'next', 'aria-label': 'Next', html: art().glyph('right', 24), onclick: () => leave(() => { if (nextN && store.isOpen(nextN)) P.startLevel(nextN); else if (nextN) BS.ui.show('levels', nextN); else BS.ui.show(match ? 'multi' : 'home'); }) })));
    root().insertBefore(el, BS.ui.layer());
    BS.ui.arm();
    function leave(then) { A().sfx('button'); A().haptic(8); el.remove(); P.leaveResults = null; P.backResults = null; BS.ui.refresh(); if (then) then(); }
    P.leaveResults = () => leave();
    P.backResults = () => leave(() => BS.ui.show(match ? 'multi' : daily ? 'home' : 'levels', session.n));
    el._leave = leave;

    for (const n of res.unlocked ? res.unlocked.slice(0, 2) : []) lines.append(h('div', {}, 'You unlocked level ' + n));
    if (res.chest) lines.append(h('div', { class: 'g-bonus' }, 'Bonus: +' + res.chest + ' Brains'));
    if (match) {
      const msg = el.querySelector('.g-msg');
      if (res.submit && res.submit.then) res.submit.then((m) => { msg.textContent = (m && m.text) || 'Score sent.'; }); else msg.textContent = 'Score saved.';
    }
    const brainsFor = (k) => (daily ? 0 : Math.max(0, Math.min(k - res.prev, res.newStars)));
    const fill = (k, quiet) => {
      const s = stars.children[k]; if (!s) return;
      s.innerHTML = art().star(true); s.classList.add('on');
      if (!daily && !match) gain.textContent = '+' + brainsFor(k + 1);
      if (!quiet) { A().sfx('star', k); A().haptic(14); burst(s); }
    };
    if (daily) gain.textContent = '+' + (res.okN >= res.total ? 3 : 0);
    if (BS.autoBot || BS.reduced()) { for (let k = 0; k < res.stars; k++) fill(k, true); return; }
    A().sfx('win');
    await BS.sleep(500);
    for (let k = 0; k < res.stars && el.isConnected; k++) {
      const dot = h('i', { class: 'g-dot' }); stars.children[k].append(dot);
      await BS.sleep(170); if (!el.isConnected) return;
      fill(k); await BS.sleep(260);
    }
    if (el.isConnected && res.stars >= 3) confetti(el);
    if (el.isConnected && !daily && !match && !res.cover) BS.ui.tutorial('stars', 'You win up to five stars on every level. Each new star also gives you one Brain.', () => el.querySelector('.g-gain'));
  }

  /** The ring of orange and black dots when a star lands. */
  function burst(star) {
    const ring = h('i', { class: 'g-burst' });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, d = h('i', { style: { background: i % 2 ? '#222' : '#FF5722' } });
      ring.append(d);
      d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * 52 + 'px,' + Math.sin(a) * 52 + 'px) scale(.3)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
    }
    star.append(ring);
    star.firstChild.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.35)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    setTimeout(() => ring.remove(), 560);
  }
  function confetti(host) {
    const cv = h('canvas', { class: 'g-confetti' }); host.append(cv);
    const W = (cv.width = host.clientWidth), H = (cv.height = host.clientHeight), x = cv.getContext('2d');
    const cols = ['#FF5722', '#E53935', '#43A047', '#222222', '#FF7043'];
    const pcs = Array.from({ length: 80 }, (_, i) => ({ x: Math.random() * W, y: -Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 1.6, vy: 2 + Math.random() * 3.4, r: 4 + Math.random() * 6, c: cols[i % cols.length], k: i % 3, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.22 }));
    const t0 = performance.now();
    (function f(now) {
      const t = now - t0; x.clearRect(0, 0, W, H);
      pcs.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = p.c; x.globalAlpha = Math.max(0, Math.min(1, (3600 - t) / 900)); x.beginPath();
        if (p.k === 0) x.rect(-p.r / 2, -p.r / 2, p.r, p.r); else if (p.k === 1) x.arc(0, 0, p.r / 2, 0, 7); else { x.moveTo(0, -p.r / 1.6); x.lineTo(p.r / 1.6, p.r / 2); x.lineTo(-p.r / 1.6, p.r / 2); }
        x.fill(); x.restore();
      });
      if (t < 3600 && cv.isConnected) requestAnimationFrame(f); else cv.remove();
    })(t0);
  }

  // ---------- test hook: a bot plays a level with the games' own solvers ----------
  BS.test = {
    /** What is being played right now (null: nothing). */
    peek: () => (cur ? Object.assign({ kind: cur.kind, n: cur.n, rounds: cur.rounds.length, game: cur.rounds[0].game, card: !!cur.c.card }, cur.at ? cur.at() : {}) : null),
    /** Plays level n to the results screen. opts: { speed } */
    async runLevel(n, opts) {
      BS.autoBot = Object.assign({ speed: 0 }, opts || {}); P.last = null;
      let fails = 0; BS.autoBot.onFail = (r) => { fails++; BS.autoBot.lastFail = r.reason || 'timeout'; return fails > 1 ? 'abort' : 'restart'; };
      begin(levelSession(n));
      const last = await new Promise((res) => {
        const t0 = Date.now();
        const t = setInterval(() => { if (P.last) { clearInterval(t); res(P.last); } else if (!cur || Date.now() - t0 > 60000) { clearInterval(t); res(null); } }, 25);
      });
      const why = BS.autoBot.lastFail; BS.autoBot = null;
      if (!last) { P.abort(); return { n, ok: false, fails, why: why || 'timeout' }; }
      if (P.leaveResults && !(opts && opts.keep)) P.leaveResults();
      return { n, stars: last.res.stars, score: last.res.score, rounds: last.out.results.length, ok: last.out.results.every((r) => r.ok) && !fails, fails, why };
    },
  };
})();
