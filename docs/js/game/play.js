/* BrainSkillz: playing a level. Intro -> rounds (puzzle + round dots + timer bar only) -> results. Also the daily challenge and 1v1 matches.
 * Mini-games register in BS.games[id] = { title, rule(d), limit(d) -> seconds, mount(ctx) -> { destroy(), bot(opts) } }. */
(function () {
  const BS = (window.BS = window.BS || {});
  BS.games = BS.games || {};
  const E = BS.engine, h = BS.h, ic = BS.ic, store = BS.store, A = () => BS.audio;
  const P = (BS.play = { last: null });
  let cur = null;                       // the session being played
  let pausedN = 0;
  BS.paused = () => pausedN > 0;
  P.active = () => !!cur;
  const root = () => document.getElementById('game');

  // ---------- sessions ----------
  function levelSession(n, salt, kind) {
    const info = E.levelInfo(n), av = E.available();
    const rounds = [];
    for (let r = 0; r < info.rounds; r++) {
      let game = info.game;
      if (info.boss && r === info.rounds - 1 && av.length > 1) game = av[(av.indexOf(info.game) + 4) % av.length];      // a boss ends with a different game
      rounds.push({ game, d: E.roundD(info, r), seed: E.roundSeed(info, r, salt), tight: info.boss ? 0.88 : 1 });
    }
    return { kind: kind || 'level', n, info, label: 'Level ' + n, sub: info.name, boss: info.boss, rounds, salt: salt || '' };
  }
  P.levelSession = levelSession;
  function dailySession() {
    const day = E.dayKey(), list = E.dailyGames(day, store.unlocked());
    return { kind: 'daily', n: 0, day, label: 'Daily challenge', sub: list.length + ' short games', boss: false, rounds: list.map((x) => ({ game: x.game, d: x.d, seed: x.seed, tight: 1 })) };
  }
  P.startLevel = (n, rect) => begin(levelSession(n), rect);
  P.startDaily = () => begin(dailySession(), null);
  P.startMatch = (n, seed, onDone, label) => { const s = levelSession(n, 'm:' + seed, 'match'); s.onDone = onDone; s.label = label || s.label; begin(s, null); };
  P.abort = () => { if (cur && cur.abort) cur.abort(); };

  // ---------- transitions ----------
  function revealFrom(rect, host, dark) {
    return new Promise((res) => {
      if (!rect || BS.reduced()) { res(); return; }
      const g = root().getBoundingClientRect(), size = Math.max(rect.width, rect.height);
      const el = h('div', { class: 'reveal', style: { left: rect.left - g.left + 'px', top: rect.top - g.top + 'px', width: rect.width + 'px', height: rect.height + 'px', background: dark ? 'var(--ink)' : 'var(--surface)', boxShadow: 'var(--shadow-m)' } });
      root().append(el);
      const k = Math.hypot(g.width, g.height) / size * 1.15;
      const a = BS.anim(el, [{ transform: 'scale(1)', background: dark ? 'var(--ink)' : 'var(--surface)' }, { transform: 'scale(' + k + ')', background: 'var(--paper)' }], 340);
      host.style.opacity = '0';
      setTimeout(() => { host.style.opacity = ''; host.style.transition = 'opacity .2s'; el.remove(); res(); }, a ? 300 : 0);
    });
  }

  // ---------- the flow ----------
  async function begin(session, rect) {
    if (cur) return;
    cur = session; session.aborted = false;
    BS.ui.hideChrome(true);
    const g = root();
    const play = h('div', { class: 'play', 'data-screen': 'play' });
    const timeI = h('i'), closeB = h('button', { class: 'icon-btn', 'aria-label': 'Leave', 'data-act': 'close-play', html: ic('close', 24) });
    const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, session.rounds.map(() => h('i')));
    const title = h('div', { class: 'pz-title', 'aria-live': 'polite' }), body = h('div', { class: 'pz-body' });
    play.append(h('div', { class: 'bar' }, closeB, h('div', { class: 'timebar', role: 'progressbar' }, timeI), h('div', { style: { width: '44px' } })), dots, h('div', { class: 'pz' }, title, body));
    g.append(play);
    const ctxRun = { play, timeI, dots, title, body, ctl: null, raf: 0 };
    session.abort = () => { session.aborted = true; if (ctxRun.cancel) ctxRun.cancel({ aborted: true }); };
    const dark = !!(rect && !!document.querySelector('.node.done'));
    await revealFrom(rect, play, false);
    closeB.addEventListener('click', () => { A().sfx('button'); leaveSheet(session, ctxRun); });
    try {
      const out = await runSession(session, ctxRun);
      if (out && out.aborted) { teardown(ctxRun, true); return; }
      play.remove(); cur = null;
      await showResults(session, out);
    } catch (e) { console.error(e); teardown(ctxRun, true); }
    if (cur === session) cur = null;
  }
  function teardown(ctxRun, back) {
    if (ctxRun.ctl) { try { ctxRun.ctl.destroy(); } catch (e) { /* ignore */ } ctxRun.ctl = null; }
    cancelAnimationFrame(ctxRun.raf); ctxRun.play.remove(); cur = null; pausedN = 0;
    BS.ui.hideChrome(false); BS.ui.refresh();
  }
  function leaveSheet(session, c) {
    pausedN++;
    const sh = BS.ui.openSheet(h('div', { class: 'col' },
      h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Leave this level?'), h('p', { class: 't14 muted', style: { margin: 0 } }, 'Your progress in this attempt is lost. No Brains are spent.'),
      h('button', { class: 'btn pri', 'data-act': 'resume', onclick: () => sh.close() }, 'Keep playing'),
      h('button', { class: 'btn link', 'data-act': 'leave', onclick: () => { sh.close(); session.abort(); } }, 'Leave')), { onClose: () => { pausedN = Math.max(0, pausedN - 1); } });
  }

  function intro(session, c) {
    return new Promise((res) => {
      if (BS.autoBot) { res(); return; }
      const first = session.kind !== 'daily';
      const g = BS.games[session.rounds[0].game];
      const go = h('button', { class: 'btn pri', 'data-act': 'start', style: { maxWidth: '320px' } }, 'Start');
      const el = h('div', { class: 'intro' },
        h('div', { class: 't12 cap muted' }, session.boss ? 'Boss level · Zone ' + (session.info.zone + 1) : session.kind === 'daily' ? 'Today' : session.kind === 'match' ? 'Versus' : 'Zone ' + (session.info.zone + 1) + ' · ' + session.info.zoneName),
        h('h1', { class: 'fr t56 big' }, session.kind === 'level' || session.kind === 'match' ? String(session.n) : 'Daily'),
        h('div', { class: 't22 fr' }, session.kind === 'daily' ? session.sub : session.sub),
        h('p', { class: 't16 muted', style: { margin: 0, maxWidth: '300px' } }, session.kind === 'daily' ? 'Three quick games. Do one to keep your streak.' : (g ? g.rule(session.rounds[0].d) : '')),
        h('div', { style: { height: '8px' } }), go);
      c.play.append(el);
      BS.anim(el.children[1], [{ transform: 'scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380);
      go.addEventListener('click', () => { A().unlock(); A().sfx('button'); A().haptic(8); el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => { el.remove(); res(); }, 200); });
    });
  }

  async function runSession(session, c) {
    await intro(session, c);
    if (session.aborted) return { aborted: true };
    const results = [], summary = { brainsUsed: 0, restarts: 0, fails: 0 };
    let i = 0;
    while (i < session.rounds.length) {
      c.dots.querySelectorAll('i').forEach((d, k) => { d.className = k < i ? 'done' : k === i ? 'cur' : ''; });
      const r = await playRound(session, i, c);
      if (r.aborted || session.aborted) return { aborted: true };
      if (r.ok) {
        results[i] = r; i++;
        if (session.kind === 'daily') BS.progress.dailyRound(session);
        await BS.sleep(BS.autoBot ? 0 : 380); continue;
      }
      summary.fails++;
      const choice = await failSheet(session, r, c);
      if (choice === 'abort' || session.aborted) return { aborted: true };
      const st = store.get();
      if (choice === 'retry' && st.brains >= 1) { store.addBrains(-1); summary.brainsUsed++; }
      else if (choice === 'skip' && st.brains >= 2) { store.addBrains(-2); summary.brainsUsed += 2; results[i] = { skipped: true, ok: false, right: 0, wrong: 0, ms: 0, limitMs: 1 }; i++; }
      else if (choice === 'restart') { results.length = 0; i = 0; summary.brainsUsed = 0; summary.restarts++; }
    }
    c.dots.querySelectorAll('i').forEach((d) => { d.className = 'done'; });
    return { results, ...summary };
  }

  // ---------- one round ----------
  function playRound(session, idx, c) {
    return new Promise(async (resolve) => {
      const rd = session.rounds[idx], G = BS.games[rd.game];
      const rng = E.rng(rd.seed);
      c.body.replaceChildren(); c.title.textContent = '';
      c.timeI.style.transform = 'scaleX(1)'; c.timeI.classList.remove('low');
      const limitMs = Math.round(G.limit(rd.d) * 1000 * (rd.tight || 1));
      const R = { right: 0, wrong: 0, progress: 0 };
      let started = false, elapsed = 0, penalty = 0, last = 0, over = false, ctl = null;
      const finish = (ok, extra) => {
        if (over) return; over = true; cancelAnimationFrame(c.raf); c.cancel = null;
        resolve(Object.assign({ ok, right: R.right, wrong: R.wrong, ms: Math.round(elapsed), limitMs, progress: R.progress }, extra || {}));
      };
      c.cancel = (x) => { if (over) return; over = true; cancelAnimationFrame(c.raf); c.cancel = null; if (ctl) { try { ctl.destroy(); } catch (e) { /* ignore */ } } resolve(x); };
      const frame = (now) => {
        c.raf = requestAnimationFrame(frame);
        const dt = Math.min(100, now - (last || now)); last = now;
        if (!started || pausedN > 0 || (document.hidden && !BS.autoBot) || BS.manualClock) return;
        elapsed += dt;
        const frac = Math.max(0, 1 - (elapsed + penalty) / limitMs);
        c.timeI.style.transform = 'scaleX(' + frac.toFixed(4) + ')';
        if (frac < 0.2) c.timeI.classList.add('low');
        if (frac <= 0) { A().sfx('fail'); A().haptic([30, 40]); fail(); }
      };
      const fail = () => { if (over) return; if (ctl) { try { ctl.freeze && ctl.freeze(); } catch (e) { /* ignore */ } } setTimeout(() => { if (ctl) { try { ctl.destroy(); } catch (e) { /* ignore */ } } }, 30); finish(false); };
      const ctx = {
        body: c.body, rng, d: rd.d, round: idx, rounds: session.rounds.length, seed: rd.seed, limitMs,
        setTitle: (t) => { c.title.textContent = t; },
        start: () => { if (!started) { started = true; last = performance.now(); } },
        right: (el, quiet) => { R.right++; if (!quiet) { A().sfx('good'); A().haptic(8); } if (el) BS.anim(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 280); },
        wrong: (el) => { R.wrong++; penalty += limitMs * 0.07; A().sfx('bad'); A().haptic([18, 30, 12]); const t = el || c.body; if (t) { t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); setTimeout(() => t.classList.remove('shake'), 300); } },
        progress: (p) => { R.progress = Math.max(0, Math.min(1, p)); },
        done: () => { if (over || !started) { if (!started) { ctx.start(); } if (over) return; } A().sfx('tick'); finish(true); },
        paused: () => pausedN > 0 || (document.hidden && !BS.autoBot),
        fail: () => { A().sfx('fail'); fail(); },
      };
      // a short breath between rounds
      c.play.classList.remove('rin'); c.body.style.opacity = '0';
      ctl = G.mount(ctx); c.ctl = ctl;
      c.title.textContent = c.title.textContent || G.rule(rd.d);
      BS.anim(c.body, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 320); c.body.style.opacity = '';
      if (!G.manualStart) ctx.start();
      last = performance.now(); c.raf = requestAnimationFrame(frame);
      if (BS.autoBot && ctl && ctl.bot) setTimeout(() => ctl.bot(BS.autoBot), 60);
      c.round = { ctx, ctl, limitMs };
    }).then((r) => { if (c.ctl) { try { c.ctl.destroy(); } catch (e) { /* ignore */ } c.ctl = null; } return r; });
  }

  // ---------- failed round ----------
  function failSheet(session, r, c) {
    return new Promise((resolve) => {
      if (BS.autoBot) { resolve(BS.autoBot.onFail ? BS.autoBot.onFail(r) : 'restart'); return; }
      const st = store.get(), near = r.progress >= 0.7;
      const done = (v) => { sh.close(); resolve(v); };
      const retry = st.brains >= 1;
      const btns = [];
      if (retry) btns.push(h('button', { class: 'btn pri', 'data-act': 'retry', onclick: () => done('retry') }, h('span', { html: ic('retry', 20) }), 'Retry round', h('span', { class: 'brains', style: { color: 'inherit', opacity: .85 } }, '1 Brain')));
      else btns.push(h('button', { class: 'btn pri', 'data-act': 'restart', onclick: () => done('restart') }, h('span', { html: ic('retry', 20) }), 'Start the level again'));
      if (retry && st.brains >= 2) btns.push(h('button', { class: 'btn sec', 'data-act': 'skip', onclick: () => done('skip') }, h('span', { html: ic('skip', 20) }), 'Skip round', h('span', { class: 'brains' }, '2 Brains')));
      if (retry) btns.push(h('button', { class: 'btn link', 'data-act': 'restart', onclick: () => done('restart') }, 'Start the level again, free'));
      const sh = BS.ui.openSheet(h('div', { class: 'col' },
        h('h2', { class: 'fr t22', style: { margin: 0 } }, near ? 'So close.' : 'Time ran out.'),
        h('p', { class: 't14 muted', style: { margin: 0 } }, near ? 'You were nearly there. The same puzzle again will feel easier.' : 'It happens. The puzzle stays the same, so you can learn it.'),
        btns), { onClose: () => { if (!resolved) { resolved = true; } } });
      let resolved = false;
    });
  }

  // ---------- progress ----------
  BS.progress = {
    dailyRound(session) {
      const day = session.day, st = store.get(), list = session.rounds.length;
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
      const score = E.levelScore(out.results, out.brainsUsed), stars = E.starsFor(score);
      const prev = st.stars[n] || 0, newStars = Math.max(0, stars - prev), before = E.rank(st.xp).i;
      const perfect = out.results.filter((r) => r.ok && r.wrong === 0).length;
      const ms = out.results.reduce((a, r) => a + (r.ms || 0), 0);
      let chest = 0, xpGain = newStars * 10 + (prev ? 0 : perfect * 5);
      store.set((s) => {
        if (stars > (s.stars[n] || 0)) s.stars[n] = stars;
        if (score > (s.best[n] || 0)) { s.best[n] = score; s.bestMs[n] = ms; }
        s.brains += newStars; s.xp += xpGain;
        if (!prev) s.clears = (s.clears || 0) + 1;
        chest = E.chest(s.clears || 0, s.lastChest); if (chest) { s.lastChest = s.clears; }
      }, true);
      const after = E.rank(store.get().xp);
      return { score, stars, prev, newStars, xpGain, chest, rankUp: after.i > before ? after : null, ms, first: !prev };
    },
  };

  // ---------- results ----------
  async function showResults(session, out) {
    BS.ui.hideChrome(true);
    const g = root();
    let res;
    if (session.kind === 'daily') {
      const day = session.day, st = store.get();
      const okN = out.results.filter((r) => r.ok).length;
      res = { score: 0, stars: 0, daily: true, okN, total: session.rounds.length };
    } else if (session.kind === 'match') {
      const score = E.levelScore(out.results, out.brainsUsed), ms = out.results.reduce((a, r) => a + (r.ms || 0), 0);
      res = { score, stars: E.starsFor(score), match: true, ms, newStars: 0 };
      if (session.onDone) { try { res.submit = session.onDone({ score, ms }); } catch (e) { /* ignore */ } }
    } else res = BS.progress.level(session, out);
    P.last = { session: { kind: session.kind, n: session.n }, out, res };

    const kiko = BS.kiko(144, 'idle');
    const stars = h('div', { class: 'starrow', 'aria-label': res.stars + ' stars' }, Array.from({ length: 5 }, (_, i) => h('span', { class: 's' + (i < res.stars ? '' : ' off'), html: ic(i < res.stars ? 'starFill' : 'star', 40) })));
    const scoreEl = h('div', { class: 'fr t56 num', 'data-score': '' }, '0');
    const words = res.daily ? (res.okN === res.total ? 'Nice focus.' : res.okN ? 'Good start.' : 'Tomorrow is fresh.') : ['', 'Cleared.', 'Nice focus.', 'Sharp work.', 'Really sharp.', 'Flawless.'][res.stars];
    const near = !res.daily && res.stars < 5 && E.nextStarAt(res.stars) - res.score <= 8 ? 'Just ' + (E.nextStarAt(res.stars) - res.score) + ' points from another star.' : '';
    const lines = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', minHeight: '56px' } });
    const nextN = session.n < E.MAX_LEVEL ? session.n + 1 : 0;
    const primary = h('button', { class: 'btn pri', 'data-act': 'next', style: { maxWidth: '360px' } }, session.kind === 'level' && nextN ? 'Next' : 'Done');
    const sec = h('div', { class: 'row', style: { justifyContent: 'center', gap: '8px' } },
      session.kind === 'level' ? h('button', { class: 'btn link', 'data-act': 'replay', onclick: () => leave(() => P.startLevel(session.n, null)) }, 'Replay') : null,
      h('button', { class: 'btn link', 'data-act': 'home', onclick: () => leave(() => BS.ui.show(session.kind === 'level' ? 'map' : session.kind === 'match' ? 'versus' : 'home')) }, session.kind === 'level' ? 'Levels' : 'Close'));
    const el = h('div', { class: 'results', 'data-screen': 'results' },
      h('div', { class: 'col' },
        kiko,
        h('h1', { class: 'fr t32', style: { margin: 0 } }, words),
        res.daily ? h('div', { class: 't16 muted' }, res.okN + ' of ' + res.total + ' games') : stars,
        res.daily ? null : scoreEl,
        res.daily ? null : h('div', { class: 't12 cap muted' }, session.label + (session.boss ? ' · Boss' : '')),
        lines, h('div', { class: 'near' }, near)),
      h('div', { style: { width: '100%', maxWidth: '360px', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' } }, primary, sec));
    g.append(el);
    A().sfx('win');
    BS.kikoPose(kiko, res.stars >= 3 ? 'cheer' : 'nod', res.stars >= 3 ? 1900 : 900);
    const leave = (then) => { el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => { el.remove(); cur = null; BS.ui.hideChrome(false); BS.ui.refresh(); if (then) then(); }, 200); };
    primary.addEventListener('click', () => { A().sfx('button'); A().haptic(8); leave(() => { if (session.kind === 'level' && nextN) P.startLevel(nextN, null); else BS.ui.show(session.kind === 'level' ? 'map' : session.kind === 'match' ? 'versus' : 'home'); }); });
    P.leaveResults = leave;
    if (res.daily) { A().sfx('good'); }
    else {
      if (BS.autoBot) { scoreEl.textContent = String(res.score); }
      else {
        BS.countUp(scoreEl, res.score, 1000);
        for (let i = 0; i < res.stars; i++) {
          await BS.sleep(i === 0 ? 420 : 300);
          const s = stars.children[i]; s.classList.add('in'); A().sfx('star', i); A().haptic(10);
        }
        await BS.sleep(300);
      }
      stars.querySelectorAll('.s').forEach((s) => s.classList.add('in'));
      if (res.newStars > 0) lines.append(h('div', { class: 'brains' }, h('span', { html: ic('brain', 20) }), '+' + res.newStars + (res.newStars === 1 ? ' Brain' : ' Brains')));
      if (res.chest) {
        const cb = h('button', { class: 'chest press', 'data-act': 'chest' }, h('span', { html: ic('gift', 24) }), h('span', { class: 't14 w6' }, 'A little something. Tap to open.'));
        cb.addEventListener('click', () => { cb.disabled = true; A().sfx('chest'); A().haptic([12, 30, 12]); store.addBrains(res.chest); cb.innerHTML = '<span class="brains">' + ic('brain', 20) + '+' + res.chest + ' ' + (res.chest === 1 ? 'Brain' : 'Brains') + '</span>'; BS.anim(cb, [{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], 320); });
        lines.append(cb);
      }
      if (res.rankUp) { await BS.sleep(BS.autoBot ? 0 : 500); rankUp(el, res.rankUp); }
    }
    if (res.match && res.submit && res.submit.then) {
      res.submit.then((m) => { if (m && m.text) lines.append(h('div', { class: 't14 muted' }, m.text)); });
    }
  }

  function rankUp(parent, r) {
    const k = BS.kiko(160, 'cheer');
    const go = h('button', { class: 'btn pri', 'data-act': 'rank-ok', style: { maxWidth: '320px' } }, 'Continue');
    const el = h('div', { class: 'rankup', 'data-screen': 'rankup' }, k, h('div', { class: 't12 cap muted' }, 'New rank'), h('h1', { class: 'fr t56', style: { margin: 0 } }, r.name), h('p', { class: 't16 muted', style: { margin: 0 } }, 'You are getting sharper.'), h('div', { style: { height: '8px' } }), go);
    parent.append(el); A().sfx('level'); A().haptic([20, 40, 20, 40, 30]);
    BS.anim(el, [{ opacity: 0 }, { opacity: 1 }], 260);
    confetti(el); store.set((s) => { s.rankSeen = r.i; });
    go.addEventListener('click', () => { el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 200); });
  }
  function confetti(host) {
    if (BS.reduced()) return;
    const cv = h('canvas', { class: 'confetti' }); host.append(cv);
    const W = cv.width = host.clientWidth * (window.devicePixelRatio > 1 ? 1.5 : 1), H = cv.height = host.clientHeight * (window.devicePixelRatio > 1 ? 1.5 : 1), x = cv.getContext('2d');
    const cols = ['#C9A24A', '#E8742A', '#1C1E3A', '#3E8E6E', '#E6E0D4'], pcs = Array.from({ length: 70 }, () => ({ x: W / 2 + (Math.random() - .5) * 80, y: H * 0.42, vx: (Math.random() - .5) * 11, vy: -Math.random() * 13 - 4, r: Math.random() * 6 + 4, c: cols[(Math.random() * cols.length) | 0], rot: Math.random() * 6, vr: (Math.random() - .5) * .3 }));
    const t0 = performance.now();
    (function f(now) {
      const t = now - t0; x.clearRect(0, 0, W, H);
      pcs.forEach((p) => { p.vy += 0.42; p.x += p.vx; p.y += p.vy; p.rot += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - t / 2200); x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
      if (t < 2200 && cv.isConnected) requestAnimationFrame(f); else cv.remove();
    })(t0);
  }

  // ---------- test hook: a bot plays a level with the games' own solvers ----------
  BS.test = {
    /** Plays level n to the results screen. opts: { speed: ms between actions } */
    async runLevel(n, opts) {
      BS.autoBot = Object.assign({ speed: 0 }, opts || {}); P.last = null;
      begin(levelSession(n), null);
      const last = await new Promise((res) => { const t = setInterval(() => { if (P.last) { clearInterval(t); res(P.last); } }, 40); setTimeout(() => { clearInterval(t); res(null); }, 90000); });
      BS.autoBot = null;
      if (last && P.leaveResults && !(opts && opts.keep)) P.leaveResults();
      return last ? { n, stars: last.res.stars, score: last.res.score, rounds: last.out.results.length, ok: last.out.results.every((r) => r.ok), fails: last.out.fails } : null;
    },
  };
})();
