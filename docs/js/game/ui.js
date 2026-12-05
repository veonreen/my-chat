/* BrainSkillz: app shell. Home, level carousel, multiplayer, and the dialogs (settings, brain shop, daily, sign in, redeem code). */
(function () {
  const BS = (window.BS = window.BS || {});
  const E = BS.engine, h = BS.h, store = BS.store;
  const art = () => BS.art;
  const MC = () => window.MC;
  const S = () => (MC() && MC().S) || {};
  const U = (BS.ui = {});
  let root, screenEl, layer, screen = 'home', toastT = 0, ready = false, levelAt = 0;
  const signedIn = () => BS.sync.signedIn();
  const tap = () => { BS.audio.sfx('button'); BS.audio.haptic(6); };
  const stack = [];

  BS.toast = function (msg, ms) {
    if (!root) return;
    root.querySelectorAll('.g-toast').forEach((n) => n.remove());
    const t = h('div', { class: 'g-toast', role: 'status' }, msg); root.append(t);
    requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, ms || 2400);
  };

  // ---------- one screen back (device / browser Back arrive through nav.js; Escape here) ----------
  U.arm = function () { if (BS.nav) BS.nav.arm(); };
  /** Close or leave the topmost thing. false = already on Home with nothing open. */
  U.back = function () {
    const tut = layer && layer.querySelector('.g-tut');
    if (tut) { tut.remove(); return true; }
    const wait = layer && layer.querySelector('.g-wait');
    if (wait) { wait.remove(); return true; }
    if (stack.length) { stack[stack.length - 1].close(); return true; }
    if (BS.play && BS.play.active()) return BS.play.back();
    if (BS.play && BS.play.backResults) { BS.play.backResults(); return true; }
    if (screen !== 'home') { U.show('home'); return true; }
    return false;
  };
  document.addEventListener('keydown', (e) => {
    const st = MC() && MC().stealth;
    if (e.key === 'Escape' && ready && !(st && st.state() === 'chat')) U.back();
  });

  // ---------- dialogs ----------
  // They stack: a sub-screen opened from a dialog covers it, and closing it (or Back) shows the one before again.
  const uncover = () => stack.forEach((x, i) => {
    const under = i < stack.length - 1, was = x.el.classList.contains('under');
    x.el.classList.toggle('under', under);
    if (was && !under && x.onShow) x.onShow();
  });
  U.dialog = function (o) {
    const body = h('div', { class: 'g-dlg-b' }, o.body || []);
    const box = h('div', { class: 'g-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title }, h('div', { class: 'g-dlg-h' + (o.kind ? ' ' + o.kind : '') }, o.title), body);
    const dim = h('div', { class: 'g-dim', 'data-dialog': o.kind || 'plain' }, box);
    const d = {
      el: dim, body, closed: false, onShow: o.onShow,
      close() { if (d.closed) return; d.closed = true; const i = stack.indexOf(d); if (i >= 0) stack.splice(i, 1); uncover(); dim.classList.remove('on'); setTimeout(() => dim.remove(), 160); if (o.onClose) o.onClose(); },
    };
    dim.addEventListener('click', (e) => { if (e.target === dim && o.dismiss !== false) d.close(); });
    layer.append(dim); void dim.offsetWidth; dim.classList.add('on');
    stack.push(d); uncover(); U.arm();
    return d;
  };
  U.closeAll = () => { stack.slice().reverse().forEach((d) => d.close()); if (layer) layer.querySelectorAll('.g-tut, .g-wait').forEach((x) => x.remove()); };
  const okBtn = (label, fn, act, cls) => h('button', { class: 'g-ob ' + (cls || 'g-dok'), 'data-act': act || 'ok', type: 'button', onclick: () => { tap(); fn(); } }, label);
  const darkRow = (left, right, fn, act, off) => h('button', { class: 'g-dbtn split', 'data-act': act, type: 'button', disabled: off, onclick: () => { tap(); fn(); } }, h('span', {}, left), h('span', {}, right));
  const brainIc = (n) => h('span', { class: 'g-bi', html: art().brain(n || 24, '#fff') });
  const info = (title, text, act) => { const d = U.dialog({ title, body: [h('p', { class: 'g-p' }, text), okBtn('OK', () => d.close(), act)] }); return d; };

  /** One-time explanation on a dark sheet, with the thing it talks about lit up. */
  U.tutorial = function (key, text, targetFn) {
    if (BS.autoBot || store.get().intro[key]) return;
    store.set((s) => { s.intro[key] = 1; });
    const el = h('div', { class: 'g-tut' }, h('p', {}, text));
    const go = h('button', { class: 'g-ob g-gotit', 'data-act': 'gotit', onclick: () => { tap(); el.remove(); } }, 'GOT IT!');
    el.append(go);
    layer.append(el); U.arm();
    const t = targetFn && targetFn();
    if (t) {
      const r = t.getBoundingClientRect(), g = root.getBoundingClientRect();
      const copy = t.cloneNode(true); copy.removeAttribute('data-act');
      const hole = h('div', { class: 'g-hole', 'aria-hidden': 'true', style: { left: r.left - g.left - 10 + 'px', top: r.top - g.top - 10 + 'px', width: r.width + 20 + 'px', height: r.height + 20 + 'px' } });
      copy.style.cssText += ';position:static;transform:none;margin:0;top:auto';
      hole.append(copy); el.append(hole);
    }
  };

  // ---------- home ----------
  const paper = '<svg class="g-paper" viewBox="0 0 360 640" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="g-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="-1" dy="2" stdDeviation="3" flood-color="#000" flood-opacity=".22"/></filter></defs><path d="M0 0 44 173 252 265 296 640H380V-20H-4Z" fill="#F4F4F4" filter="url(#g-sh)"/></svg>';
  const circle = (cls, icon, label, act, fn, x, y, badge) => h('button', { class: 'g-circle g-abs ' + cls, 'data-act': act, 'aria-label': label, style: { left: x, top: y }, onclick: () => { tap(); fn(); } }, h('span', { html: art().glyph(icon, 24) }), badge ? h('i', { class: 'g-badge' }) : null);
  function renderHome() {
    const st = store.get(), day = E.dayKey(), dailyLeft = (st.dailyDone[day] || 0) < 3;
    const L = '11.9%', R = '88.1%';
    return h('div', { class: 'g-stage g-home', id: 'view-home' },
      h('div', { class: 'g-logo', 'aria-label': 'BrainSkillz' }, h('div', { class: 'g-word' }, h('b', {}, 'BRAINSKILLZ'), h('small', {}, 'HOW SHARP IS YOUR BRAIN?')), h('span', { class: 'g-mascot', html: art().mascot(58) })),
      circle('k', 'share', 'Share', 'share', () => U.share('Come and test your brain with me in BrainSkillz!'), L, '43.7%'),
      circle('k', 'cart', 'Brain shop', 'shop', () => U.openShop(), L, '62%'),
      circle('k', 'gear', 'Settings', 'settings', () => U.openSettings(), L, '80.3%'),
      circle('o', 'thumb', 'My skillz', 'stats', () => U.openStats(), R, '43.7%'),
      circle('o', 'gridPlus', 'Daily challenge', 'daily', () => U.openDaily(), R, '62%', dailyLeft),
      circle('o', 'info', 'About', 'about', () => U.openAbout(), R, '80.3%'),
      h('button', { class: 'g-menu g-abs', 'data-act': 'single', style: { top: '57.6%' }, onclick: () => { tap(); U.pleaseWait(() => U.show('levels', nextLevel())); } }, 'Singleplayer'),
      h('button', { class: 'g-menu g-abs', 'data-act': 'multi', style: { top: '66.5%' }, onclick: () => { tap(); U.pleaseWait(() => U.show('multi')); } }, 'Multiplayer'),
      h('div', { class: 'g-paperwrap', html: paper }));
  }
  U.pleaseWait = function (then) {
    if (BS.reduced()) { then(); return; }
    const el = h('div', { class: 'g-wait' }, h('b', {}, 'Please wait..'), h('i'));
    layer.append(el);
    setTimeout(() => { if (!el.isConnected) return; el.remove(); then(); }, 420);
  };

  // ---------- level carousel ----------
  /** The level to show first: the lowest open level without stars, otherwise the highest open one. */
  function nextLevel() {
    let last = 1;
    for (let n = 1; n <= E.MAX_LEVEL; n++) { if (!store.isOpen(n)) continue; last = n; if (!store.get().stars[n]) return n; }
    return last;
  }
  U.continueLevel = () => nextLevel();
  function renderLevels() {
    if (!levelAt) levelAt = nextLevel();
    const st = store.get();
    const title = h('div', { class: 'g-at g-lvtitle', style: { top: '15.4%' } }, 'LEVEL ' + levelAt);
    const counts = h('div', { class: 'g-at g-counts', style: { top: '22.9%' } },
      h('span', { 'data-stars': '' }, h('b', {}, store.totalStars() + '\\' + E.totalPossible), h('i', { class: 'g-star40', html: art().star(true) })),
      h('span', {}, h('b', { 'data-brains': '' }, String(st.brains)), h('i', { html: art().brain(42) })));
    const ghost = h('div', { class: 'g-ghost', html: art().brain('100%', '#fff') });
    const track = h('div', { class: 'g-track' });
    const startB = h('button', { class: 'g-ob g-start', 'data-act': 'start', onclick: () => { tap(); start(levelAt); } }, 'START');
    const row = h('div', { class: 'g-at g-startrow', style: { top: '76.4%' } },
      h('button', { class: 'g-ob g-nav', 'data-act': 'prev', 'aria-label': 'Previous level', html: art().glyph('left', 24), onclick: () => { tap(); go(levelAt - 1); } }),
      startB,
      h('button', { class: 'g-ob g-nav', 'data-act': 'nextlv', 'aria-label': 'Next level', html: art().glyph('right', 24), onclick: () => { tap(); go(levelAt + 1); } }));
    const isAndroid = /Android/i.test(navigator.userAgent);
    const el = h('div', { class: 'g-stage g-levels', id: 'view-levels' }, ghost, track, title, counts, row,
      isAndroid ? null : h('button', { class: 'g-homebtn', 'data-act': 'home', 'aria-label': 'Home', html: art().glyph('left', 22), onclick: () => { tap(); U.show('home'); } }));
    const cards = new Map();
    let pos = levelAt, drag = null, raf = 0;
    const cardFor = (n) => {
      const open = store.isOpen(n), s = st.stars[n] || 0;
      const inner = h('div', { class: 'g-thumb', 'aria-hidden': 'true' });
      const c = h('button', { class: 'g-lcard' + (open ? '' : ' locked'), 'data-level': n, 'aria-label': 'Level ' + n + (open ? '' : ', locked') },
        inner,
        open ? h('span', { class: 'g-strip' }, Array.from({ length: 5 }, (_, i) => h('i', { html: art().star(i < s) })))
          : h('span', { class: 'g-lock' }, h('i', { html: art().padlock(150) }), h('b', {}, String(E.need(n)), h('em', { html: art().star(true) }))));
      c.addEventListener('click', () => { if (el._moved) return; tap(); if (n === levelAt) start(n); else go(n); });
      track.append(c);
      BS.play.thumb(n, inner);
      return c;
    };
    const layout = () => {
      const W = el.clientWidth || 360, H = el.clientHeight || 640;
      const cw = Math.min(H * 0.417 * 162 / 267, W * 0.56), base = cw / 360, gap = cw * 1.055;
      const mid = Math.round(pos), want = new Set();
      for (let n = mid - 2; n <= mid + 2; n++) if (n >= 1 && n <= E.MAX_LEVEL) want.add(n);
      cards.forEach((c, n) => { if (!want.has(n)) { c.remove(); cards.delete(n); } });
      want.forEach((n) => {
        if (!cards.has(n)) cards.set(n, cardFor(n));
        const c = cards.get(n), off = n - pos, k = 1 - 0.26 * Math.min(1, Math.abs(off));
        c.style.transform = 'translate(-50%,-50%) translateX(' + (off * gap).toFixed(1) + 'px) scale(' + (base * k).toFixed(4) + ')';
        c.style.zIndex = 10 - Math.round(Math.abs(off) * 2);
      });
    };
    const setTitle = (n) => { levelAt = n; title.textContent = 'LEVEL ' + n; };
    const glide = (to) => {
      cancelAnimationFrame(raf);
      const from = pos, t0 = performance.now(), ms = BS.reduced() ? 1 : Math.min(420, 220 + Math.abs(to - from) * 60);
      (function f(now) { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); pos = from + (to - from) * e; layout(); if (k < 1) raf = requestAnimationFrame(f); else ghost.classList.remove('on'); })(t0);
    };
    const go = (n) => { n = Math.max(1, Math.min(E.MAX_LEVEL, n)); if (n !== levelAt) { setTitle(n); ghost.classList.add('on'); BS.audio.sfx('tick'); } glide(n); };
    const start = (n) => {
      if (!store.isOpen(n)) { BS.audio.sfx('bad'); info('Level locked', 'You need ' + E.need(n) + ' stars for this level', 'locked-ok'); return; }
      BS.play.startLevel(n);
    };
    track.addEventListener('pointerdown', (e) => { cancelAnimationFrame(raf); el._moved = false; drag = { x: e.clientX, p: pos, v: 0, lx: e.clientX, lt: performance.now(), id: e.pointerId }; });
    track.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const cw = Math.min(el.clientHeight * 0.417 * 162 / 267, el.clientWidth * 0.56), dx = e.clientX - drag.x;
      if (Math.abs(dx) > 8 && !el._moved) { el._moved = true; ghost.classList.add('on'); try { track.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ } }
      if (!el._moved) return;
      const now = performance.now(); drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.lt); drag.lx = e.clientX; drag.lt = now;
      pos = Math.max(0.6, Math.min(E.MAX_LEVEL + 0.4, drag.p - dx / (cw * 1.055)));
      const n = Math.max(1, Math.min(E.MAX_LEVEL, Math.round(pos))); if (n !== levelAt) { setTitle(n); BS.audio.sfx('tick'); }
      layout();
    });
    const up = () => {
      if (!drag) return;
      const fling = performance.now() - drag.lt < 90 ? -drag.v * 1.4 : 0; drag = null;
      if (!el._moved) return;
      const n = Math.max(1, Math.min(E.MAX_LEVEL, Math.round(pos + fling)));
      setTitle(n); glide(n); setTimeout(() => { el._moved = false; }, 60);
    };
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); go(levelAt + (e.deltaY + e.deltaX > 0 ? 1 : -1)); }, { passive: false });
    el._layout = layout; el._go = go;
    return el;
  }

  // ---------- multiplayer ----------
  function renderMulti() {
    const box = h('div', { class: 'g-multi' });
    if (BS.versus) BS.versus.render(box);
    const isAndroid = /Android/i.test(navigator.userAgent);
    return h('div', { class: 'g-stage g-multiscreen', id: 'view-multi' }, h('div', { class: 'g-mtitle' }, 'MULTIPLAYER'), box,
      isAndroid ? null : h('button', { class: 'g-homebtn', 'data-act': 'home', 'aria-label': 'Home', html: art().glyph('left', 22), onclick: () => { tap(); U.show('home'); } }));
  }

  // ---------- settings ----------
  U.openSettings = function () {
    const A = BS.audio;
    const row = (title, value, fn, act) => {
      const v = h('small', {}, value);
      return h('button', { class: 'g-row', 'data-act': act, type: 'button', onclick: () => { tap(); fn(v); } }, h('b', {}, title), v);
    };
    const toggle = (title, key, on, off, after, act) => row(title, store.get().settings[key] ? on : off, (v) => {
      store.set((s) => { s.settings[key] = !s.settings[key]; });
      const now = store.get().settings[key]; v.textContent = now ? on : off; if (after) after(now);
    }, act);
    const who = () => (signedIn() ? playerName() : 'Guest · playing on this device');
    const d = U.dialog({ title: 'Settings', kind: 'deep', onShow: () => { const v = d.body.querySelector('[data-act=account] small'); if (v) v.textContent = who(); }, body: [
      h('div', { class: 'g-rows' },
        toggle('Sound', 'sfx', 'On', 'Off', (v) => { if (v) A.sfx('good'); }, 'sound'),
        toggle('Music', 'music', 'On', 'Off', () => A.refresh(), 'music'),
        toggle('Vibration', 'haptics', 'On', 'Off', (v) => { if (v) A.haptic(30); }, 'vibration'),
        toggle('Color-blind', 'colorblind', 'Yes', 'No', (v) => root.classList.toggle('cb', v), 'colorblind'),
        row('Challenge alerts', 'Get told when a challenge is waiting', () => challengeAlerts(), 'alerts'),
        row('Test challenge alert', 'Sends one to your own devices', () => testAlert(), 'test-alert'),
        row('Redeem code', 'Got a code? Enter it here', () => U.openRedeem(), 'redeem'),
        row('Account', who(), () => U.openAccount(), 'account')),
    ] });
  };

  // ---------- account ----------
  const playerName = () => (S().me && S().me.username) || 'player';
  U.openAccount = function () {
    const row = (a, b) => h('div', { class: 'g-row flat' }, h('b', { 'data-player': '' }, a), h('small', {}, b));
    const d = U.dialog({ title: 'Account', kind: 'deep', body: signedIn()
      ? [h('div', { class: 'g-rows' }, row(playerName(), 'Signed in on this device')), okBtn('Log out', () => logOut(), 'logout', 'g-dok wide'), okBtn('Close', () => d.close(), 'account-close')]
      : [h('div', { class: 'g-rows' }, row('Guest', 'Playing on this device')), okBtn('Sign in', () => { d.close(); U.openSignIn(); }, 'signin', 'g-dok wide'), okBtn('Close', () => d.close(), 'account-close')] });
  };

  // ---------- brain shop / earning ----------
  const giftTaken = () => (store.get().daily && store.get().daily.gift) === E.dayKey();
  function claimGift() {
    if (giftTaken()) return false;
    store.set((s) => { s.daily.gift = E.dayKey(); s.brains += 3; }, true);
    BS.audio.sfx('chest'); BS.toast('+3 Brains'); return true;
  }
  const own = () => h('p', { class: 'g-p g-ownline' }, 'You own: ' + store.get().brains, h('span', { html: art().brain(26) }));
  U.openShop = function () {
    const paint = () => {
      d.body.replaceChildren(own(),
        darkRow([h('b', {}, '3'), brainIc(), ' Daily gift'], giftTaken() ? 'Tomorrow' : 'Free', () => { claimGift(); paint(); }, 'gift', giftTaken()),
        darkRow([h('b', {}, '3'), brainIc(), ' Daily challenge'], 'Play', () => { d.close(); U.openDaily(); }, 'shop-daily'),
        darkRow([h('b', {}, '1'), brainIc(), ' Every new star'], 'Play', () => { d.close(); U.show('levels', nextLevel()); }, 'shop-play'),
        darkRow([h('b', {}, '2'), brainIc(), ' First 1v1 win'], 'Play', () => { d.close(); U.show('multi'); }, 'shop-multi'),
        h('p', { class: 'g-fine' }, 'Brains can not be bought. You win them by playing.'));
    };
    const d = U.dialog({ title: 'Brain shop', body: [] }); paint();
  };
  /** From the "Oops" screen: ways to get Brains without leaving the level. */
  U.earn = function (after) {
    const paint = () => {
      d.body.replaceChildren(own(),
        darkRow([h('b', {}, '3'), brainIc(), ' Daily gift'], giftTaken() ? 'Tomorrow' : 'Free', () => { claimGift(); paint(); }, 'gift', giftTaken()),
        h('p', { class: 'g-fine' }, 'Every new star on a level gives one Brain, and the daily challenge gives three.'),
        okBtn('Close', () => d.close(), 'earn-close'));
    };
    const d = U.dialog({ title: 'Earn Brains', body: [], onClose: after }); paint();
  };
  U.notEnough = function (after) {
    const d = U.dialog({ title: 'Not enough Brains', body: [h('p', { class: 'g-p' }, 'You need more Brains for that.'), h('div', { class: 'g-two' }, okBtn('Close', () => d.close(), 'ne-close'), okBtn('Earn Brains', () => { d.close(); U.earn(after); }, 'ne-earn'))] });
  };
  U.saveMe = function (pick) {
    const opt = (label, cost, v) => darkRow(label, [h('b', {}, String(cost)), brainIc()], () => { if (store.get().brains < cost) { d.close(); U.notEnough(); return; } d.close(); pick(v); }, 'save-' + v);
    const d = U.dialog({ title: 'Save Me', body: [own(), opt('Pass this round', E.COST.pass, 'pass'), opt('Pass level with 5 stars', E.COST.perfect, 'perfect'), okBtn('Close', () => d.close(), 'save-close')] });
  };

  // ---------- daily challenge + streak ----------
  U.openDaily = function () {
    const st = store.get(), day = E.dayKey(), list = E.dailyGames(day, store.cleared() + 1), done = Math.min(3, st.dailyDone[day] || 0);
    const alive = st.streak.last === day || st.streak.last === E.dayKey(Date.now() - 86400000), sn = alive ? st.streak.n : 0;
    const tiles = list.map((x, i) => h('div', { class: 'g-dtile' + (i < done ? ' done' : '') }, h('span', { html: art().star(i < done) }), h('b', {}, E.NAMES[x.game]), h('small', {}, i < done ? 'Done today' : 'Game ' + (i + 1) + ' of 3')));
    tiles.push(h('button', { class: 'g-dtile', 'data-act': 'streak', onclick: () => { tap(); openFreeze(); } }, h('span', { html: art().brain(40) }), h('b', {}, sn + ' day streak'), h('small', {}, 'Freeze: ' + (st.streak.freezes || 0))));
    const d = U.dialog({ title: 'Daily challenge', body: [h('div', { class: 'g-dtiles' }, tiles),
      h('div', { class: 'g-two' }, okBtn('Close', () => d.close(), 'daily-close'), okBtn(done >= 3 ? 'Play again' : 'Play', () => { d.close(); BS.play.startDaily(); }, 'daily-play'))] });
  };
  function openFreeze() {
    const d = U.dialog({ title: 'Streak freeze', body: [own(), h('p', { class: 'g-p' }, 'A freeze covers one missed day, so your streak stays alive.'),
      darkRow('Get one freeze', [h('b', {}, '3'), brainIc()], () => { if (store.get().brains < 3) { d.close(); U.notEnough(); return; } store.set((s) => { s.brains -= 3; s.streak.freezes = (s.streak.freezes || 0) + 1; }, true); BS.toast('Freeze added.'); d.close(); }, 'freeze'),
      okBtn('Close', () => d.close(), 'freeze-close')] });
  }
  U.openStats = function () {
    const st = store.get(), r = E.rank(st.xp);
    const row = (a, b) => h('div', { class: 'g-row flat' }, h('b', {}, a), h('small', {}, b));
    const d = U.dialog({ title: 'My skillz', kind: 'deep', body: [h('div', { class: 'g-rows' },
      row('Rank', r.name), row('Stars', store.totalStars() + ' of ' + E.totalPossible), row('Levels cleared', String(store.cleared())), row('Best streak', (st.streak.best || 0) + ' days'), row('Brains', String(st.brains))),
      okBtn('Close', () => d.close(), 'stats-close')] });
  };
  U.openAbout = function () {
    const row = (a, b) => h('div', { class: 'g-row flat' }, h('b', {}, a), h('small', {}, b));
    const d = U.dialog({ title: 'BrainSkillz', body: [h('div', { class: 'g-rows' },
      row('How to play', 'Pass every round of a level. Be quick to win up to 5 stars.'),
      row('Brains', 'One for each new star. Use them to retry a round or to pass it.'),
      row('Version', String(window.MYCHAT_VERSION || '') + ' · no ads, no payments'),
      row('Music and alert tone', 'Snowfall and Forget Me Not by Kistol, CC0 1.0 (opengameart.org)'),
      row('Fonts', 'Acme and Roboto, SIL Open Font License 1.1'),
      row('Art and sounds', 'Made for this app, Kiko the fox included')),
      okBtn('Close', () => d.close(), 'about-close')] });
  };
  U.share = async function (text) {
    try { if (navigator.share) { await navigator.share({ title: 'BrainSkillz', text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); BS.toast('Copied. Paste it anywhere.'); } catch (e) { BS.toast('Sharing is not available here.'); }
  };

  // ---------- challenge alerts ----------
  async function challengeAlerts() {
    if (!signedIn()) { U.openSignIn('Sign in to get challenge alerts.'); return; }
    const ring = MC().ring;
    if (ring && ring.openSetup) { ring.openSetup(); return; }
    try { const r = await MC().core.askNotif(); BS.toast(r === 'granted' ? 'Challenge alerts are on.' : 'Allow notifications in your browser settings.'); } catch (e) { BS.toast('Could not turn alerts on.'); }
  }
  async function testAlert() {
    if (!signedIn()) { U.openSignIn('Sign in to test alerts.'); return; }
    if (MC().ring.isNative) { MC().ring.openTest(); return; }              // the phone's status checklist, then the test
    try { await MC().ring.ring(true); BS.toast('Test alert on its way.'); } catch (e) { BS.toast('Could not send the test.'); }
  }
  function logOut() {
    let going = false;
    const yes = okBtn('Log out', async () => {
      if (going) return; going = true; yes.disabled = true; yes.textContent = 'Logging out';
      if (await MC().core.logout()) return;                   // the page reloads
      going = false; yes.disabled = false; yes.textContent = 'Log out'; BS.toast('No connection. Logging out needs the internet.', 3500);
    }, 'so-yes');
    const d = U.dialog({ title: 'Log out?', body: [h('p', { class: 'g-p' }, 'This removes your account and its progress from this device. Signing in again brings your saved progress back.'), h('div', { class: 'g-two' }, okBtn('Cancel', () => d.close(), 'so-no'), yes)] });
  }

  // ---------- sign in ----------
  const userInput = () => h('input', { id: 'f-user', name: 'username', autocomplete: 'username', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', maxlength: '20', placeholder: 'Username', 'aria-label': 'Username' });
  const passInput = () => h('input', { id: 'f-pass', name: 'password', type: 'password', autocomplete: 'current-password', maxlength: '100', placeholder: 'Password', 'aria-label': 'Password' });
  U.openSignIn = function (why) {
    let mode = 'in';
    const err = h('div', { class: 'g-err', role: 'alert' });
    const user = userInput(), pass = passInput();
    const nameI = h('input', { id: 'f-name', autocomplete: 'nickname', maxlength: '40', placeholder: 'Display name', 'aria-label': 'Display name', style: { display: 'none' } });
    const go = h('button', { class: 'g-ob g-dok wide', type: 'submit', 'data-act': 'signin-go' }, 'Sign in');
    const sw = h('button', { class: 'g-link', type: 'button', 'data-act': 'signin-switch' }, 'New here? Create an account');
    const form = h('form', { class: 'g-form', novalidate: true }, h('p', { class: 'g-p' }, why || 'Keep your progress on every device and play against a friend.'), user, nameI, pass, err, go, sw);
    const d = U.dialog({ title: 'Sign in', kind: 'form', body: [form], dismiss: false });
    form.append(h('button', { class: 'g-link', type: 'button', 'data-act': 'signin-close', onclick: () => d.close() }, 'Close'));
    sw.addEventListener('click', () => {
      mode = mode === 'in' ? 'up' : 'in'; nameI.style.display = mode === 'up' ? '' : 'none'; go.textContent = mode === 'up' ? 'Create account' : 'Sign in';
      sw.textContent = mode === 'up' ? 'I already have an account' : 'New here? Create an account'; pass.autocomplete = mode === 'up' ? 'new-password' : 'current-password'; err.textContent = '';
      // no new accounts right now: say so at once, before anyone fills in the form
      if (mode === 'up') Promise.resolve().then(() => MC().api.call('config')).then((c) => { if (c && c.full && mode === 'up' && !d.closed) inviteOnly(d); }).catch(() => { /* offline: the form stays */ });
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); err.textContent = '';
      const un = user.value.trim().toLowerCase(), pw = pass.value, nm = nameI.value.trim();
      if (!un || !pw) { err.textContent = 'Enter your username and password.'; return; }
      if (mode === 'up') {
        if (!/^[a-z0-9_.]{3,20}$/.test(un)) { err.textContent = 'Username: 3 to 20 letters, numbers, _ or .'; return; }
        if (pw.length < 6) { err.textContent = 'Use at least 6 characters for the password.'; return; }
        if (!nm) { err.textContent = 'Add a display name.'; return; }
      }
      go.disabled = true; go.textContent = 'One moment';
      try {
        const core = MC().core;
        if (mode === 'in') await core.login(un, pw); else await core.signup({ username: un, password: pw, name: nm });
        U.closeAll(); await U.afterSignIn(true);
      } catch (e) {
        if (e && e.code === 'full') { if (!d.closed) inviteOnly(d); return; }
        err.textContent = friendly(e); go.disabled = false; go.textContent = mode === 'up' ? 'Create account' : 'Sign in'; BS.audio.sfx('bad');
      }
    });
    setTimeout(() => { try { user.focus(); } catch (e) { /* ignore */ } }, 300);
  };
  /** New accounts are closed: an ordinary game message, not an error. */
  function inviteOnly(form) { form.close(); info('Cloud sync', 'Cloud sync is invite-only right now. Keep playing as guest!', 'invite-ok'); }
  function friendly(e) {
    if (!e) return 'Something went wrong.';
    if (e.code === 'network') return 'Cannot reach the server. Check your connection.';
    if (e.code === 'rate_limited') return 'Too many tries. Please wait a moment.';
    if (e.code === 'full') return 'Cloud sync is invite-only right now. Keep playing as guest!';
    return e.message && e.message.length < 90 ? e.message : 'Something went wrong.';
  }
  /** After a login (or at start with a saved login): connect, sync progress, refresh the screens. */
  U.afterSignIn = async function (fresh, opts) {
    try { await MC().core.startApp(); } catch (e) {
      if (e && e.code === 'auth') { MC().core.forceLogout('Your session ended. Sign in again to keep syncing.'); return; }
      U.offline = true; U.refresh(); if (fresh) BS.toast('Signed in. Waiting for a connection.');
      clearTimeout(U.retryT); U.retryT = setTimeout(() => U.afterSignIn(false), 15000); return;
    }
    U.offline = false;
    await BS.sync.run();
    if (BS.versus) BS.versus.load();
    try { MC().ring.register(); if (!(opts && opts.quiet)) MC().ring.offerSetupOnce(); } catch (e) { /* not in the app */ }
    U.refresh(); if (fresh) BS.toast('Signed in. Progress synced.');
  };

  // ---------- redeem code ----------
  // Works signed in, and also for a guest: the typed code stays only in this dialog's memory while the person signs in once on this
  // device, then it is checked straight away. The code is never saved, logged or sent anywhere.
  U.openRedeem = function () {
    const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
    const waitReady = async () => { for (let i = 0; i < 48 && !(S().running); i++) await sleepMs(250); return !!S().running; };
    const attempt = async (v) => {
      if (!(await waitReady())) return 'offline';
      const wanted = () => !d.closed;                                  // Back / Cancel while checking: stay in the game
      let res = await MC().stealth.redeem(v, wanted);
      if (res === 'wrong' && v !== v.trim() && v.trim()) res = await MC().stealth.redeem(v.trim(), wanted);      // a keyboard may add a space
      return res;
    };
    let held = '';                                       // only while the sign-in step is open
    const d = U.dialog({ title: 'Redeem code', kind: 'form', body: [], dismiss: false, onClose: () => { held = ''; } });
    const shake = (el) => { BS.audio.sfx('bad'); if (el.animate) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 230 }); };
    const cancel = () => h('button', { class: 'g-link', type: 'button', 'data-act': 'redeem-close', onclick: () => d.close() }, 'Cancel');

    function codeStep(message) {
      const err = h('div', { class: 'g-err', role: 'alert' }, message || '');
      const input = h('input', { id: 'rc-input', type: 'text', name: 'redeem', placeholder: 'Enter code', 'aria-label': 'Code', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', inputmode: 'text', enterkeyhint: 'done', maxlength: '64', 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other' });
      const go = h('button', { class: 'g-ob g-dok wide', 'data-act': 'redeem-go', type: 'submit' }, 'Redeem');
      const form = h('form', { class: 'g-form', novalidate: true, autocomplete: 'off' }, h('p', { class: 'g-p' }, 'Got a code? Type it here.'), input, err, go, cancel());
      d.body.replaceChildren(form);
      // One check at a time; a newer request while one is running is queued (latest wins), never dropped.
      let busy = false, queued = false, last = '';
      const run = async (auto) => {
        if (busy) { queued = true; return; }
        const v = input.value; if (!v.trim() || (auto && v === last)) return;
        if (!signedIn()) { if (!auto) signStep(v); return; }
        busy = true; go.disabled = true; err.textContent = ''; go.textContent = 'Checking';
        let res = 'wrong';
        try { res = await attempt(v); } catch (e) { res = 'offline'; }
        busy = false; go.disabled = false; go.textContent = 'Redeem';
        if (res === 'ok') { input.value = ''; d.close(); return; }
        last = v;
        if (queued) { queued = false; if (input.value !== v) { run(false); return; } }
        err.textContent = res === 'offline' ? 'No connection. Try again in a moment.' : 'Invalid code';
        if (res === 'wrong') shake(input);
      };
      form.addEventListener('submit', (e) => { e.preventDefault(); run(false); });
      // when the typed length equals the known code length, check at once (never on a half-typed code)
      input.addEventListener('input', () => { err.textContent = ''; const n = MC().core.codeLen(); if (n && signedIn() && input.value.length === n) run(true); });
      setTimeout(() => { try { input.focus(); } catch (e) { /* ignore */ } }, 250);
    }

    function signStep(code) {
      held = code;
      const err = h('div', { class: 'g-err', role: 'alert' });
      const user = userInput(), pass = passInput();
      const go = h('button', { class: 'g-ob g-dok wide', type: 'submit', 'data-act': 'signin-go' }, 'Continue');
      const form = h('form', { class: 'g-form', novalidate: true }, h('p', { class: 'g-p' }, 'You are playing as a guest. Sign in on this device to check your code.'), user, pass, err, go, cancel());
      d.body.replaceChildren(form);
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault(); err.textContent = '';
        const un = user.value.trim().toLowerCase(), pw = pass.value;
        if (!un || !pw) { err.textContent = 'Enter your username and password.'; return; }
        go.disabled = true; go.textContent = 'Checking';
        try { await MC().core.login(un, pw); } catch (e) { err.textContent = friendly(e); go.disabled = false; go.textContent = 'Continue'; shake(pass); return; }
        pass.value = '';
        await U.afterSignIn(false, { quiet: true });
        if (d.closed) return;
        let res = 'wrong';
        try { res = await attempt(held); } catch (e) { res = 'offline'; }
        held = '';
        if (res === 'ok') { d.close(); return; }
        codeStep(res === 'offline' ? 'Signed in. No connection yet, try the code again.' : 'Invalid code');
      });
      setTimeout(() => { try { user.focus(); } catch (e) { /* ignore */ } }, 250);
    }
    codeStep();
  };

  // ---------- screens ----------
  const RENDER = { home: renderHome, levels: renderLevels, multi: renderMulti };
  function paint() {
    const el = RENDER[screen]();
    screenEl.replaceChildren(el);
    if (el._layout) el._layout();
  }
  U.refresh = function () { if (!ready || (BS.play && BS.play.active())) return; paint(); };
  U.show = function (name, level) {
    if (!RENDER[name]) name = 'home';
    screen = name; if (name === 'levels' && level) levelAt = level;
    paint();
    if (name !== 'home') U.arm();
    if (name === 'multi' && BS.versus) BS.versus.load();
  };
  U.screen = () => screen;
  U.level = () => levelAt;
  U.root = () => root;
  U.layer = () => layer;

  U.init = function () {
    if (ready) return;
    root = document.getElementById('game'); if (!root) return;
    screenEl = h('div', { class: 'g-screens' });
    layer = h('div', { class: 'g-layer' });
    root.append(screenEl, layer);
    root.classList.toggle('cb', !!store.get().settings.colorblind);
    // redraw only when something shown on the current screen changed
    let sig = '';
    store.on(() => { const s = store.get(); const now = [store.totalStars(), s.brains, s.dailyDone[E.dayKey()] || 0].join('|'); if (now !== sig) { sig = now; U.refresh(); } });
    window.addEventListener('resize', () => { const el = screenEl.firstChild; if (el && el._layout) el._layout(); });
    ready = true; paint();
    root.addEventListener('pointerdown', () => { BS.audio.unlock(); BS.audio.music(true); }, { once: true });
    BS.audio.music(true);
  };
})();
