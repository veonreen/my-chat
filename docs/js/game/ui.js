/* BrainSkillz: app shell. Four tabs (Home, Levels, Versus, Me), sheets and pages (Settings, About, Sign in, Redeem code). */
(function () {
  const BS = (window.BS = window.BS || {});
  const E = BS.engine, h = BS.h, ic = BS.ic, store = BS.store;
  const MC = () => window.MC;
  const S = () => (MC() && MC().S) || {};
  const U = (BS.ui = {});
  let root, layer, tabsEl, inkEl, tab = 'home', views = {}, tabBtns = {}, toastT = 0, ready = false;
  const TABS = [['home', 'Home', 'home'], ['map', 'Levels', 'map'], ['versus', 'Versus', 'versus'], ['me', 'Me', 'me']];
  const signedIn = () => BS.sync.signedIn();

  // ---------- helpers ----------
  BS.toast = function (msg, ms) {
    if (!root) return;
    root.querySelectorAll('.toast').forEach((n) => n.remove());
    const t = h('div', { class: 'toast', role: 'status' }, msg); root.append(t);
    requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, ms || 2400);
  };
  const tap = () => { BS.audio.sfx('button'); BS.audio.haptic(6); };
  BS.countUp = function (el, to, ms, fmt) {
    const t0 = performance.now(), f = fmt || ((x) => Math.round(x));
    if (BS.reduced()) { el.textContent = f(to); return; }
    (function step(now) { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = f(to * e); if (k < 1) requestAnimationFrame(step); })(t0);
  };
  const starsRow = (n, size, total) => h('span', { class: 'stars', html: Array.from({ length: total || 5 }, (_, i) => '<span class="' + (i < n ? '' : 'off') + '">' + ic(i < n ? 'starFill' : 'star', size || 14) + '</span>').join('') });
  const greeting = () => { const x = new Date().getHours(); return x < 5 ? 'Good night' : x < 12 ? 'Good morning' : x < 17 ? 'Good afternoon' : x < 22 ? 'Good evening' : 'Good night'; };

  // ---------- sheets + pages ----------
  const stack = [];
  U.openSheet = function (content, opts) {
    const scrim = h('div', { class: 'scrim' });
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'grab' }), content);
    layer.append(scrim, sheet);
    requestAnimationFrame(() => requestAnimationFrame(() => { scrim.classList.add('on'); sheet.classList.add('on'); }));
    const o = { el: sheet, closed: false, close() {
      if (o.closed) return; o.closed = true; scrim.classList.remove('on'); sheet.classList.remove('on');
      const i = stack.indexOf(o); if (i >= 0) stack.splice(i, 1);
      setTimeout(() => { scrim.remove(); sheet.remove(); }, 380); if (opts && opts.onClose) opts.onClose();
    } };
    scrim.addEventListener('click', () => o.close());
    stack.push(o); return o;
  };
  U.pushPage = function (title, body, opts) {
    const back = h('button', { class: 'icon-btn', 'aria-label': 'Back', html: ic('chevL', 24), onclick: () => { tap(); o.close(); } });
    const page = h('div', { class: 'page' }, h('div', { class: 'col' }, h('div', { class: 'top' }, back, h('h2', { class: 'fr t22', style: { margin: 0 } }, title)), body));
    layer.append(page); void page.offsetWidth;
    requestAnimationFrame(() => page.classList.add('on'));
    const o = { el: page, close() { page.classList.remove('on'); const i = stack.indexOf(o); if (i >= 0) stack.splice(i, 1); setTimeout(() => page.remove(), 400); if (opts && opts.onClose) opts.onClose(); } };
    stack.push(o); return o;
  };
  U.closeAll = () => { stack.slice().reverse().forEach((o) => o.close()); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close(); });

  // ---------- Home ----------
  function renderHome() {
    const st = store.get(), n = Math.min(E.MAX_LEVEL, store.unlocked()), info = E.levelInfo(n), best = st.stars[n] || 0;
    const day = E.dayKey(), dl = E.dailyGames(day, store.unlocked()), done = Math.min(dl.length, st.dailyDone[day] || 0);
    const alive = st.streak.last === day || st.streak.last === E.dayKey(Date.now() - 86400000);
    const sn = alive ? st.streak.n : 0;
    const wk = []; for (let i = 6; i >= 0; i--) { const k = E.dayKey(Date.now() - i * 86400000); wk.push(h('i', { class: st.dailyDone[k] ? 'f' : i === 0 ? 't' : '' })); }
    const kiko = BS.kiko(128, 'idle');
    const play = h('button', { class: 'btn pri', 'data-act': 'continue', onclick: () => { tap(); BS.play.startLevel(n, play.getBoundingClientRect()); } }, info.boss ? 'Face the boss' : 'Play', h('span', { html: ic('arrowR', 20) }));
    const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    return h('div', { class: 'col' },
      h('div', { class: 'hd' },
        h('div', {}, h('div', { class: 't14 muted' }, date), h('h1', { class: 'fr t32' }, greeting())),
        h('div', { class: 'brains', title: 'Brains', 'aria-label': st.brains + ' Brains' }, h('span', { html: ic('brain', 22) }), h('span', { class: 'num', 'data-brains': '' }, String(st.brains)))),
      h('div', { class: 'card cont' }, kiko,
        h('div', { class: 'info' },
          h('div', { class: 't12 cap muted' }, st.clears ? 'Continue' : 'Start here'),
          h('h2', { class: 'fr t32 lv' }, 'Level ' + n),
          h('div', { class: 't14 muted' }, info.name + ' · ' + info.zoneName),
          h('div', { style: { marginTop: '8px' } }, starsRow(best, 16))),
        play),
      h('button', { class: 'streak line press', onclick: () => { tap(); openStreak(); } },
        h('span', { html: ic('flame', 24 ), style: { color: sn ? 'var(--ink)' : 'var(--muted)' } }),
        h('div', { class: 'grow' }, h('div', { class: 't14 w6' }, sn ? sn + ' day streak' : 'Start a streak'), h('div', { class: 't12 muted' }, sn ? 'Play one daily game to keep it' : 'One daily game is enough')),
        h('div', { class: 'wk' }, wk)),
      h('button', { class: 'daily line press', 'data-act': 'daily', onclick: () => { tap(); BS.play.startDaily(); } },
        h('span', { html: ic('calendar', 24 ), style: { color: 'var(--muted)' } }),
        h('div', { class: 'grow' }, h('div', { class: 't14 w6' }, 'Daily challenge'), h('div', { class: 't12 muted' }, done >= dl.length ? 'Done for today. Nice focus.' : done + ' of ' + dl.length + ' · +3 Brains')),
        done >= dl.length ? h('span', { class: 'ok', html: ic('check', 20 ) }) : h('span', { class: 'muted', html: ic('chevR', 20) })));
  }
  function openStreak() {
    const st = store.get(), can = st.brains >= 3;
    const sh = U.openSheet(h('div', { class: 'col' },
      h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Streak Freeze'),
      h('p', { class: 't14 muted', style: { margin: 0 } }, 'A freeze covers one missed day, so your streak stays alive. You hold ' + (st.streak.freezes || 0) + '.'),
      h('button', { class: 'btn pri', disabled: !can, onclick: () => { if (st.brains < 3) return; store.set((s) => { s.brains -= 3; s.streak.freezes = (s.streak.freezes || 0) + 1; }, true); BS.audio.sfx('good'); BS.toast('Freeze added.'); sh.close(); } }, h('span', { html: ic('snow', 20) }), 'Get one for 3 Brains'),
      h('button', { class: 'btn link', onclick: () => sh.close() }, 'Not now')));
  }

  // ---------- Levels (map) ----------
  function renderMap() {
    const st = store.get(), cur = store.unlocked(), zones = [];
    for (let z = 0; z < 10; z++) {
      const H = 10 * 96 + 16, pts = [];
      const path = h('div', { class: 'path', style: { height: H + 'px', width: '320px' } });
      for (let i = 0; i < 10; i++) { const dx = Math.round(Math.sin(i * 0.95 + z * 0.7 + 0.5) * 92); pts.push([160 + dx, 44 + i * 96]); }
      let d = 'M' + pts[0][0] + ' ' + pts[0][1];
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2; d += ' C' + x0 + ' ' + my + ' ' + x1 + ' ' + my + ' ' + x1 + ' ' + y1; }
      const doneIdx = pts.filter((_, i) => (st.stars[z * 10 + i + 1] || 0) > 0).length;
      path.insertAdjacentHTML('beforeend', '<svg class="trail" viewBox="0 0 320 ' + H + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="color-mix(in srgb, var(--muted) 32%, transparent)" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/></svg>');
      for (let i = 0; i < 10; i++) {
        const n = z * 10 + i + 1, s = st.stars[n] || 0, boss = i === 9, locked = n > cur, isCur = n === cur && !s;
        const disc = h('div', { class: 'disc' }, locked ? h('span', { html: ic('lock', 18) }) : boss && !s ? h('span', { html: ic('crown', 24) }) : String(n));
        const node = h('button', { class: 'node ' + (s ? 'done' : isCur ? 'cur' : locked ? 'lock' : '') + (boss ? ' boss' : ''), 'data-level': n, 'aria-label': 'Level ' + n + (locked ? ' locked' : ''), style: { left: pts[i][0] + 'px', top: (pts[i][1] - 28) + 'px' },
          onclick: () => { if (locked) { BS.audio.sfx('bad'); BS.audio.haptic(12); BS.anim(disc, [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], 260); BS.toast('Clear level ' + (cur) + ' first.'); return; } tap(); BS.play.startLevel(n, disc.getBoundingClientRect()); } },
          disc, h('div', { class: 'st', html: s ? Array.from({ length: s }, () => ic('starFill', 10)).join('') : '' }));
        path.append(node);
      }
      zones.push(h('section', { class: 'zone', 'data-zone': z }, h('div', { class: 'zone-h' }, h('div', { class: 't12 cap muted' }, 'Zone ' + (z + 1)), h('h2', { class: 'fr t22' }, E.ZONES[z])), path));
    }
    return h('div', { class: 'col', style: { gap: '0' } },
      h('div', { style: { marginBottom: '16px' } }, h('div', { class: 't14 muted' }, store.cleared() + ' of 100 cleared'), h('h1', { class: 'fr t32', style: { margin: '4px 0 0' } }, 'Levels')), zones);
  }

  // ---------- Versus ----------
  function renderVersus() {
    const box = h('div', { class: 'col' }, h('div', {}, h('div', { class: 't14 muted' }, 'Same level, same moment'), h('h1', { class: 'fr t32', style: { margin: '4px 0 0' } }, 'Versus')));
    if (BS.versus) BS.versus.render(box); return box;
  }

  // ---------- Me ----------
  function renderMe() {
    const st = store.get(), r = E.rank(st.xp), si = signedIn(), nm = (si && S().me && S().me.username) || 'Player';
    const list = [];
    if (!si) list.push(h('button', { class: 'li press', 'data-act': 'signin', onclick: () => { tap(); U.openSignIn(); } }, h('span', { html: ic('cloud', 24) }), h('div', { class: 'grow t16 w6', style: { color: 'var(--accent)' } }, 'Sign in to sync'), h('span', { class: 'muted', html: ic('chevR', 20) })));
    list.push(h('button', { class: 'li press', 'data-act': 'settings', onclick: () => { tap(); U.openSettings(); } }, h('span', { html: ic('sliders', 24) }), h('div', { class: 'grow t16' }, 'Settings'), h('span', { class: 'muted', html: ic('chevR', 20) })));
    list.push(h('button', { class: 'li press', 'data-act': 'about', onclick: () => { tap(); U.openAbout(); } }, h('span', { html: ic('info', 24) }), h('div', { class: 'grow t16' }, 'About'), h('span', { class: 'muted', html: ic('chevR', 20) })));
    const xp = h('i'); xp.style.transform = 'scaleX(' + Math.max(0.02, r.frac) + ')';
    return h('div', { class: 'col' },
      h('div', { class: 'row', style: { gap: '16px' } },
        h('div', { class: 'avatar' }, (nm[0] || 'P').toUpperCase()),
        h('div', { class: 'grow' }, h('h1', { class: 'fr t22', style: { margin: 0 } }, si ? nm : 'Guest'), h('div', { class: 't14 muted' }, si ? 'Synced' : 'Playing on this device'))),
      h('div', { class: 'card', style: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' } },
        h('div', {}, h('div', { class: 't12 cap muted' }, 'Rank'), h('div', { class: 'fr t32' }, r.name)),
        h('div', { class: 'xp' }, xp),
        h('div', { class: 't14 muted' }, store.totalStars() + ' stars · ' + store.cleared() + ' levels · best streak ' + (st.streak.best || 0))),
      h('div', { class: 'list' }, list));
  }

  // ---------- Settings / About ----------
  function toggleRow(icon, title, sub, on, set) {
    const sw = h('span', { class: 'sw' + (on ? ' on' : '') });
    const row = h('button', { class: 'li', role: 'switch', 'aria-checked': String(!!on), onclick: () => { on = !on; sw.classList.toggle('on', on); row.setAttribute('aria-checked', String(on)); set(on); BS.audio.haptic(6); } },
      h('span', { html: ic(icon, 24) }), h('div', { class: 'grow t16' }, title, sub ? h('small', {}, sub) : null), sw);
    return row;
  }
  U.openSettings = function () {
    const st = store.get(), set = st.settings, A = BS.audio;
    const themeNow = (MC() && MC().S.settings.theme) || 'light';
    const seg = h('div', { class: 'seg', role: 'tablist' });
    [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['auto', 'Auto', 'auto']].forEach(([v, l, i]) => seg.append(h('button', { class: v === themeNow ? 'on' : '', 'data-theme-opt': v, onclick: (e) => { MC().core.setTheme(v); seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); A.haptic(6); } }, h('span', { html: ic(i, 18) }), l)));
    const body = h('div', { class: 'col' },
      h('div', { class: 'sec-h' }, 'Sound'),
      h('div', { class: 'list' },
        toggleRow('sound', 'Sound effects', null, set.sfx, (v) => { store.set((s) => { s.settings.sfx = v; }); if (v) A.sfx('good'); }),
        toggleRow('music', 'Music', null, set.music, (v) => { store.set((s) => { s.settings.music = v; }); A.refresh(); }),
        toggleRow('vibrate', 'Haptics', null, set.haptics, (v) => { store.set((s) => { s.settings.haptics = v; }); if (v) A.haptic(14); })),
      h('div', { class: 'sec-h' }, 'Appearance'), seg,
      h('div', { class: 'sec-h' }, 'Alerts'),
      h('div', { class: 'list' },
        h('button', { class: 'li press', 'data-act': 'alerts', onclick: () => { tap(); challengeAlerts(); } }, h('span', { html: ic('bell', 24) }), h('div', { class: 'grow t16' }, 'Challenge alerts', h('small', {}, 'Get told when a challenge is waiting')), h('span', { class: 'muted', html: ic('chevR', 20) })),
        h('button', { class: 'li press', 'data-act': 'test-alert', onclick: () => { tap(); testAlert(); } }, h('span', { html: ic('flag', 24) }), h('div', { class: 'grow t16' }, 'Test challenge alert', h('small', {}, 'Sends one to your own devices')), h('span', { class: 'muted', html: ic('chevR', 20) }))),
      h('div', { class: 'sec-h' }, 'Account'),
      h('div', { class: 'list' },
        h('button', { class: 'li press', 'data-act': 'redeem', onclick: () => { tap(); U.openRedeem(); } }, h('span', { html: ic('gift', 24) }), h('div', { class: 'grow t16' }, 'Redeem code'), h('span', { class: 'muted', html: ic('chevR', 20) })),
        signedIn() ? h('button', { class: 'li press', 'data-act': 'signout', onclick: () => { tap(); signOut(); } }, h('span', { html: ic('logout', 24) }), h('div', { class: 'grow t16' }, 'Sign out')) : null,
        h('button', { class: 'li press', onclick: () => { tap(); U.openAbout(); } }, h('span', { html: ic('info', 24) }), h('div', { class: 'grow t16' }, 'About'), h('span', { class: 'muted', html: ic('chevR', 20) }))));
    U.pushPage('Settings', body);
  };
  U.openAbout = function () {
    const row = (a, b) => h('div', { style: { padding: '12px 0', borderBottom: '1px solid var(--hair)' } }, h('div', { class: 't14 w6' }, a), h('div', { class: 't14 muted' }, b));
    U.pushPage('About', h('div', { class: 'col', style: { gap: '16px' } },
      h('div', { class: 't14 muted' }, 'BrainSkillz ' + (window.MYCHAT_VERSION || '')),
      h('p', { class: 't16', style: { margin: 0 } }, 'Short brain games for a calm minute or two. No ads, no payments.'),
      h('div', { class: 'sec-h' }, 'Credits'),
      h('div', {},
        row('Music: Snowfall', 'By Kistol. CC0 1.0. opengameart.org/content/snowfall'),
        row('Alert tone: Forget Me Not', 'By Kistol. CC0 1.0. opengameart.org/content/forget-me-not'),
        row('Fonts', 'Fraunces and Inter Tight. SIL Open Font License 1.1.'),
        row('Art, icons and Kiko', 'Original work for this app.'))));
  };

  // ---------- Challenge alerts ----------
  async function challengeAlerts() {
    if (!signedIn()) { U.openSignIn('Sign in to get challenge alerts.'); return; }
    const ring = MC().ring;
    if (ring && ring.openSetup) { ring.openSetup(); return; }
    try { const r = await MC().core.askNotif(); BS.toast(r === 'granted' ? 'Challenge alerts are on.' : 'Allow notifications in your browser settings.'); } catch (e) { BS.toast('Could not turn alerts on.'); }
  }
  async function testAlert() {
    if (!signedIn()) { U.openSignIn('Sign in to test alerts.'); return; }
    try { await MC().ring.ring(true); BS.toast('Test alert on its way.'); } catch (e) { BS.toast('Could not send the test.'); }
  }
  async function signOut() {
    const sh = U.openSheet(h('div', { class: 'col' }, h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Sign out?'), h('p', { class: 't14 muted', style: { margin: 0 } }, 'Your progress stays on this device. Alerts stop until you sign in again.'),
      h('button', { class: 'btn pri', onclick: () => { sh.close(); MC().core.logout(); } }, 'Sign out'), h('button', { class: 'btn link', onclick: () => sh.close() }, 'Cancel')));
  }

  // ---------- Sign in ----------
  U.openSignIn = function (why) {
    let mode = 'in';
    const err = h('div', { class: 'err', role: 'alert' });
    const user = h('input', { id: 'f-user', name: 'username', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: '20', placeholder: 'Username' });
    const nameI = h('input', { id: 'f-name', autocomplete: 'nickname', maxlength: '40', placeholder: 'Display name' });
    const pass = h('input', { id: 'f-pass', name: 'password', type: 'password', autocomplete: 'current-password', maxlength: '100', placeholder: 'Password' });
    const nameF = h('div', { class: 'field', style: { display: 'none' } }, h('label', {}, 'Display name'), nameI);
    const go = h('button', { class: 'btn pri', type: 'submit', 'data-act': 'signin-go' }, 'Sign in');
    const sw = h('button', { class: 'btn link', type: 'button', style: { alignSelf: 'center' } }, 'New here? Create an account');
    const title = h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Sign in to sync');
    const sub = h('p', { class: 't14 muted', style: { margin: 0 } }, why || 'Keep your progress on every device and play against a friend.');
    const setMode = (m) => {
      mode = m; nameF.style.display = m === 'up' ? '' : 'none'; go.firstChild.textContent = m === 'up' ? 'Create account' : 'Sign in';
      title.textContent = m === 'up' ? 'Create your account' : 'Sign in to sync'; sw.textContent = m === 'up' ? 'I already have an account' : 'New here? Create an account';
      pass.autocomplete = m === 'up' ? 'new-password' : 'current-password'; err.textContent = '';
    };
    sw.addEventListener('click', () => setMode(mode === 'in' ? 'up' : 'in'));
    const form = h('form', { class: 'col', style: { gap: '16px' }, novalidate: true }, title, sub,
      h('div', { class: 'field' }, h('label', {}, 'Username'), user), nameF, h('div', { class: 'field' }, h('label', {}, 'Password'), pass), err, go, sw);
    const sh = U.openSheet(form);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); err.textContent = '';
      const un = user.value.trim().toLowerCase(), pw = pass.value, nm = nameI.value.trim();
      if (!un || !pw) { err.textContent = 'Enter your username and password.'; return; }
      if (mode === 'up') {
        if (!/^[a-z0-9_.]{3,20}$/.test(un)) { err.textContent = 'Username: 3 to 20 letters, numbers, _ or .'; return; }
        if (pw.length < 6) { err.textContent = 'Use at least 6 characters for the password.'; return; }
        if (!nm) { err.textContent = 'Add a display name.'; return; }
      }
      go.disabled = true; go.firstChild.textContent = 'One moment';
      try {
        const core = MC().core;
        if (mode === 'in') await core.login(un, pw); else await core.signup({ username: un, password: pw, name: nm });
        sh.close(); await U.afterSignIn(true);
      } catch (e) {
        err.textContent = friendly(e); go.disabled = false; go.firstChild.textContent = mode === 'up' ? 'Create account' : 'Sign in'; BS.audio.sfx('bad');
      }
    });
    setTimeout(() => { try { user.focus(); } catch (e) { /* ignore */ } }, 400);
  };
  function friendly(e) {
    if (!e) return 'Something went wrong.';
    if (e.code === 'network') return 'Cannot reach the server. Check your connection.';
    if (e.code === 'rate_limited') return 'Too many tries. Please wait a moment.';
    if (e.code === 'full') return 'This game is full for new accounts.';
    return e.message && e.message.length < 90 ? e.message : 'Something went wrong.';
  }
  /** After a login (or at start with a saved login): connect, sync progress, refresh the screens. */
  U.afterSignIn = async function (fresh) {
    try { await MC().core.startApp(); } catch (e) {
      if (e && e.code === 'auth') { MC().core.forceLogout('Your session ended. Sign in again to keep syncing.'); return; }
      U.offline = true; U.refresh(); if (fresh) BS.toast('Signed in. Waiting for a connection.');
      clearTimeout(U.retryT); U.retryT = setTimeout(() => U.afterSignIn(false), 15000); return;
    }
    U.offline = false;
    await BS.sync.run();
    if (BS.versus) BS.versus.load();
    try { MC().ring.register(); MC().ring.offerSetupOnce(); } catch (e) { /* not in the app */ }
    U.refresh(); if (fresh) BS.toast('Signed in. Progress synced.');
  };

  // ---------- Redeem code ----------
  U.openRedeem = function () {
    const err = h('div', { class: 'err', role: 'alert' });
    const input = h('input', { id: 'rc-input', type: 'text', name: 'redeem', placeholder: 'Enter code', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', maxlength: '64', 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other' });
    const go = h('button', { class: 'btn pri', 'data-act': 'redeem-go', type: 'submit' }, 'Redeem');
    const form = h('form', { class: 'col', novalidate: true, autocomplete: 'off' }, h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Redeem code'), h('p', { class: 't14 muted', style: { margin: 0 } }, 'Got a code? Enter it here.'),
      h('div', { class: 'field' }, h('label', { for: 'rc-input' }, 'Code'), input), err, go, h('button', { class: 'btn link', type: 'button', onclick: () => sh.close() }, 'Cancel'));
    const sh = U.openSheet(form);
    // One check at a time; a newer request while one is running is queued (latest wins), never dropped.
    let busy = false, queued = false, last = '';
    const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
    const waitReady = async () => { for (let i = 0; i < 40 && !(MC().S && MC().S.running); i++) await sleepMs(250); return !!(MC().S && MC().S.running); };
    const attempt = async (v) => {
      let res = await MC().stealth.redeem(v);
      if (res === 'wrong' && v !== v.trim() && v.trim()) res = await MC().stealth.redeem(v.trim());      // a keyboard may add a space
      return res;
    };
    const run = async (auto) => {
      if (busy) { queued = true; return; }
      const v = input.value; if (!v || (auto && v === last)) return;
      if (!signedIn()) { err.textContent = 'Sign in to redeem a code.'; return; }
      busy = true; go.disabled = true; err.textContent = ''; go.firstChild.textContent = 'Checking';
      let res = 'wrong';
      try { res = (await waitReady()) ? await attempt(v) : 'offline'; } catch (e) { res = 'offline'; }
      busy = false; go.disabled = false; go.firstChild.textContent = 'Redeem';
      if (res === 'ok') { input.value = ''; sh.close(); return; }
      last = v;
      if (queued) { queued = false; if (input.value !== v) { run(false); return; } }
      err.textContent = res === 'offline' ? 'No connection. Try again in a moment.' : 'Invalid code';
      if (res === 'wrong') { BS.audio.sfx('bad'); BS.anim(input, [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], 220); }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); run(false); });
    // when the typed length equals the known code length, check at once (never on a half-typed code)
    input.addEventListener('input', () => { err.textContent = ''; const n = MC().core.codeLen(); if (n && input.value.length === n) run(true); });
    setTimeout(() => { try { input.focus(); } catch (e) { /* ignore */ } }, 400);
  };

  // ---------- tabs ----------
  const RENDER = { home: renderHome, map: renderMap, versus: renderVersus, me: renderMe };
  function paint(t) {
    const v = views[t]; if (!v) return;
    const keep = v.scrollTop; v.replaceChildren(RENDER[t]()); v.scrollTop = keep;
  }
  U.refresh = function () { if (!ready) return; paint(tab); };
  U.show = function (t, instant) {
    if (!views[t]) return;
    if (t !== tab || !views[t].children.length) { tab = t; paint(t); }
    Object.keys(views).forEach((k) => views[k].classList.toggle('on', k === t));
    Object.keys(tabBtns).forEach((k) => { tabBtns[k].classList.toggle('on', k === t); tabBtns[k].setAttribute('aria-selected', String(k === t)); });
    const i = TABS.findIndex((x) => x[0] === t); inkEl.style.transform = 'translateX(' + i * 100 + '%)';
    if (t === 'map') { const c = views.map.querySelector('.node.cur') || views.map.querySelector('.node.done:last-of-type'); if (c) setTimeout(() => { views.map.scrollTop = c.offsetTop + c.closest('.zone').offsetTop - 220; }, instant ? 0 : 60); }
    if (t === 'versus' && BS.versus) BS.versus.load();
  };
  U.tab = () => tab;
  U.root = () => root;
  U.layer = () => layer;

  U.init = function () {
    if (ready) return;
    root = document.getElementById('game'); if (!root) return;
    root.style.setProperty('--spring', CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)') ? BS.SPRING : BS.SPRING_FALLBACK);
    TABS.forEach(([k]) => { views[k] = h('div', { class: 'view', id: 'view-' + k, role: 'tabpanel' }); root.append(views[k]); });
    inkEl = h('i', { class: 'ink' });
    tabsEl = h('nav', { class: 'tabs', role: 'tablist', 'aria-label': 'Main' }, inkEl, TABS.map(([k, label, icon]) => (tabBtns[k] = h('button', { class: 'tab', role: 'tab', 'data-tab': k, onclick: () => { if (tab !== k) { BS.audio.sfx('tap'); BS.audio.haptic(5); } U.show(k); } }, h('span', { html: ic(icon, 24) }), h('span', {}, label)))));
    layer = h('div', { class: 'layer' });
    root.append(tabsEl, layer);
    store.on(() => { if (!BS.play || !BS.play.active()) U.refresh(); });
    ready = true; U.show('home', true);
    root.addEventListener('pointerdown', () => { BS.audio.unlock(); BS.audio.music(true); }, { once: true });
    BS.audio.music(true);
  };
  U.hideChrome = (on) => { tabsEl.style.display = on ? 'none' : ''; };
})();
