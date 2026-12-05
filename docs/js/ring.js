/* BrainSkillz: "Challenge alert" (the wake-up alert, disguised as a daily-challenge reminder; it must never look like a phone call).
 *  - Sender: the button in the chat header. Status shown: Sent / Seen / Playing / Later / Missed.
 *  - Receiver on the web / Windows: full-screen game alert with Kiko + the "Forget Me Not" tone growing louder over 10 s (tab open);
 *    a push with requireInteraction when the tab is closed (see sw.js).
 *  - Receiver inside the Android app: the NATIVE code sounds it (full-screen alert, alarm volume, vibration). The web layer
 *    then stays quiet, so nothing sounds twice. This file only talks to the native plugin ("GalaxyRing") for setup + FCM address.
 *  Stealth: every text here is the same disguised line. No names, no message text, no "call". */
(function () {
  const MC = window.MC, { u } = MC, S = MC.S, core = MC.core, api = MC.api;
  const h = u.h;
  const TXT = '⏰ Your daily challenge ends soon!', SUB = 'Play now to keep your streak.';
  const RING_MS = 45000;

  // ================= native bridge (Android app only) =================
  const cap = window.Capacitor;
  const isNative = !!(cap && ((cap.isNativePlatform && cap.isNativePlatform()) || (cap.getPlatform && cap.getPlatform() === 'android')));
  const plugin = () => (cap && cap.Plugins && cap.Plugins.GalaxyRing) || null;
  const nat = async (name, args) => { const p = plugin(); if (!p || typeof p[name] !== 'function') throw new Error('native ' + name + ' missing'); return p[name](args || {}); };
  let fcmToken = '';
  async function register() {                                // hand this phone's FCM address to the server (so it can be rung)
    if (!isNative) return;
    try {
      const r = await nat('getToken');
      if (r && r.token) { fcmToken = r.token; await api.call('fcmreg', { fcm: r.token }); }
    } catch (e) { /* no Firebase yet / offline: tried again on the next connect */ }
  }
  /** This phone's alert address (asked again if this page never registered it). '' outside the app. */
  async function address() {
    if (isNative && !fcmToken) { try { const r = await nat('getToken'); fcmToken = (r && r.token) || ''; } catch (e) { /* no Firebase / offline */ } }
    return fcmToken;
  }
  /** Signed out: the app throws its alert address away and empties its secure storage. */
  async function forgetDevice() {
    fcmToken = '';
    if (isNative) { try { await nat('forget'); } catch (e) { /* an older app: the server already forgot the address */ } }
  }
  if (isNative) {
    api.on('state', (ok) => { if (ok) register(); });
    try { const p = plugin(); if (p && p.addListener) p.addListener('tokenRefresh', () => register()); } catch (e) { /* ignore */ }
  }

  // ================= looping tone (web) =================
  // Fallback only (when the recording cannot play): glassy bell strikes, 4 s loop, volume rising over 10 s.
  let ac = null, tone = null;
  function bell(ctx, dest, t0, f, g) {
    const parts = [[1, 1, 1.5], [2, 0.42, 2.2], [3.01, 0.26, 3.2], [4.16, 0.14, 5]];
    for (const [r, a, dec] of parts) {
      const o = ctx.createOscillator(), gn = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * r;
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.linearRampToValueAtTime(g * a, t0 + 0.004); gn.gain.setTargetAtTime(0, t0 + 0.004, 1 / dec);
      o.connect(gn); gn.connect(dest); o.start(t0); o.stop(t0 + 2.6);
    }
    const b = ctx.createOscillator(), bg = ctx.createGain();     // body one octave below
    b.type = 'sine'; b.frequency.value = f / 2; bg.gain.setValueAtTime(0.0001, t0); bg.gain.linearRampToValueAtTime(g * 0.5, t0 + 0.004); bg.gain.setTargetAtTime(0, t0 + 0.004, 1 / 1.9);
    b.connect(bg); bg.connect(dest); b.start(t0); b.stop(t0 + 2.6);
  }
  function startTone() {
    stopTone();
    try {
      const a = new Audio('audio/forget-me-not.mp3'); a.loop = true; a.volume = 0.1;
      const p = a.play(); const t0 = Date.now();
      const ramp = setInterval(() => { a.volume = Math.min(1, 0.1 + 0.9 * ((Date.now() - t0) / 10000)); }, 200);
      const vib = setInterval(() => u.haptic([500, 250, 500, 250, 900]), 3000); u.haptic([500, 250, 500, 250, 900]);
      tone = { audio: a, ramp, vib };
      if (p && p.catch) p.catch(() => { if (tone && tone.audio === a) { clearInterval(ramp); clearInterval(vib); tone = null; synthTone(); } });
      return;
    } catch (e) { /* fall back to the synthesised chime */ }
    synthTone();
  }
  function synthTone() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (!ac || ac.state === 'closed') ac = new AC(); ac.resume && ac.resume(); } catch (e) { return; }
    const ctx = ac, master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
    master.gain.setValueAtTime(0.1, ctx.currentTime); master.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 10);   // louder over 10 s
    master.connect(comp); comp.connect(ctx.destination);
    let next = ctx.currentTime + 0.05;
    const phrase = (t) => {
      [1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => bell(ctx, master, t + i * 0.42, f, i === 3 ? 0.5 : 0.4));      // rising cascade
      bell(ctx, master, t, 523.25, 0.45);
      [1760, 1567.98, 1318.51, 1174.66].forEach((f, i) => bell(ctx, master, t + 2.0 + i * 0.3, f, 0.35));              // falling answer
      [[523.25, 0.45], [783.99, 0.35], [1046.5, 0.4], [1318.51, 0.3]].forEach(([f, g]) => bell(ctx, master, t + 3.05, f, g));   // chord
    };
    phrase(next); next += 4;
    const timer = setInterval(() => { if (next - ctx.currentTime < 1.2) { phrase(next); next += 4; } }, 400);
    const vib = setInterval(() => u.haptic([500, 250, 500, 250, 900]), 3000); u.haptic([500, 250, 500, 250, 900]);
    tone = { master, ctx, timer, vib };
  }
  function stopTone() {
    if (!tone) return;
    if (tone.audio) { const t = tone; tone = null; clearInterval(t.ramp); clearInterval(t.vib); u.haptic(0); try { t.audio.pause(); } catch (e) { /* ignore */ } return; }
    const { master, ctx, timer, vib } = tone; tone = null;
    clearInterval(timer); clearInterval(vib); u.haptic(0);
    try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => { try { master.disconnect(); } catch (e) { /* ignore */ } }, 400); } catch (e) { /* ignore */ }
  }

  // ================= receiving: full-screen overlay (web / Windows) =================
  let cur = null;                                            // { id, ack, timer }
  function ack(state) { if (cur && cur.ack) api.call('ringack', { ack: cur.ack, state }).catch(() => {}); }
  function dismiss() {
    if (cur) clearTimeout(cur.timer);
    cur = null; stopTone();
    const ov = document.getElementById('ring-ov'); if (ov) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); }
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (!cur) return; if (e.key === 'Enter') { e.preventDefault(); answer(); } else if (e.key === 'Escape') { e.preventDefault(); decline(); } }
  function answer() { ack('answered'); dismiss(); try { window.focus(); } catch (e) { /* ignore */ } }
  function decline() { ack('declined'); dismiss(); }
  function show(d) {
    if (!d || !d.id || !/^[a-f0-9]{32}$/.test(d.ack || '')) return;
    if (cur && cur.id === d.id) return;
    if (cur) dismiss();
    cur = { id: d.id, ack: d.ack, timer: setTimeout(dismiss, RING_MS) };
    const B = window.BS, kiko = B && B.kiko ? B.kiko(176, 'idle') : null;
    const ov = h('div', { id: 'ring-ov', class: 'bs-alert', role: 'alertdialog', 'aria-label': TXT },
      h('div', { class: 'bs-al-in' },
        kiko,
        h('div', { class: 'bs-al-eyebrow' }, 'BrainSkillz'),
        h('h1', { class: 'bs-al-t' }, TXT),
        h('p', { class: 'bs-al-s' }, SUB),
        h('div', { class: 'bs-al-b' },
          h('button', { class: 'bs-al-play', type: 'button', onclick: answer }, 'Play'),
          h('button', { class: 'bs-al-later', type: 'button', onclick: decline }, 'Later'))));
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    document.addEventListener('keydown', onKey, true);
    startTone();
    ack('seen');                                              // the caller sees "Seen"
  }

  // ================= calling: header button + status =================
  const COOL = 30;
  let coolT = 0, coolLeft = 0, curRing = '', statusT = 0;
  const $ = (id) => document.getElementById(id);
  const LABEL = { ringing: 'Sent', seen: 'Seen', answered: 'Playing', declined: 'Later', missed: 'Missed' };
  function setStatus(text, kind) {
    const el = $('ring-status'); if (!el) return;
    clearTimeout(statusT);
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text; el.dataset.kind = kind || ''; el.classList.remove('hidden');
    if (kind && kind !== 'ringing' && kind !== 'seen') statusT = setTimeout(() => el.classList.add('hidden'), 15000);
  }
  function renderBtn() {
    const b = $('btn-ring'); if (!b) return;
    b.disabled = coolLeft > 0; b.classList.toggle('cool', coolLeft > 0);
    b.title = coolLeft > 0 ? 'Wait ' + coolLeft + ' s' : 'Send a challenge alert';
    let n = b.querySelector('.cd'); if (coolLeft > 0) { if (!n) { n = h('b', { class: 'cd' }); b.append(n); } n.textContent = String(coolLeft); } else if (n) n.remove();
  }
  function startCool(sec) {
    clearInterval(coolT); coolLeft = Math.max(1, Math.ceil(sec)); renderBtn();
    coolT = setInterval(() => { coolLeft--; renderBtn(); if (coolLeft <= 0) clearInterval(coolT); }, 1000);
  }
  async function ring(test) {
    if (coolLeft > 0 && !test) return u.toast('Please wait ' + coolLeft + ' s before sending another');
    u.haptic(12);
    try {
      const r = await api.call('ring', test ? { test: true } : {});
      curRing = r.ring.id; setStatus(LABEL.ringing, 'ringing');
      if (!test) startCool(r.ring.cooldown || COOL);
      return r;
    } catch (e) {
      if (e.code === 'too_soon' || e.code === 'too_many') { if (!test) startCool(e.retryIn || COOL); u.toast(e.code === 'too_soon' ? 'Please wait a little before sending another' : e.message); }
      else if (e.code === 'no_peer') u.toast('There is nobody to alert yet');
      else u.toast(e.code === 'network' ? 'No connection. Try again.' : (e.message || 'Could not send'));
      throw e;
    }
  }
  api.on('ring', (d) => { if (!isNative) show(d); });                 // inside the Android app the native code sounds it
  api.on('ringstop', (d) => { if (cur && d && d.id === cur.id) dismiss(); });
  api.on('ringstate', (d) => { if (!d || !LABEL[d.state]) return; if (d.id !== curRing && d.state === 'ringing') curRing = d.id; if (d.id === curRing) setStatus(LABEL[d.state], d.state); });

  // ================= Android: status checklist + setup steps =================
  // Phone makers keep their own switches that no app can read: those are shown as steps with an "Open" button.
  const COLOR_STEPS = (batt) => [
    ['auto', 'Auto-launch', 'In the list, switch BrainSkillz on. If the app page opens instead: Battery usage → allow auto launch.', 'openAutoStartSettings'],
    ['batt', 'Battery: Unrestricted', batt, 'openAppSettings'],
    ['lock', 'Lock screen and pop-ups', 'Here switch on Lock screen and Banner. Then in App info → Permissions allow “Display on lock screen” / pop-up windows, if your phone lists them.', 'openChannelSettings'],
  ];
  const BRAND_STEPS = {
    realme: COLOR_STEPS('App info → Battery usage → switch on “Allow background activity”.'),
    oppo: COLOR_STEPS('App info → Battery usage → switch on “Allow background activity”.'),
    oneplus: COLOR_STEPS('App info → Battery → “Unrestricted” (or Allow background activity). Also lock the app in Recents (app card → lock).'),
    xiaomi: [['auto', 'Autostart', 'Switch BrainSkillz on.', 'openAutoStartSettings'], ['batt', 'Battery saver', 'App info → Battery saver → “No restrictions”.', 'openAppSettings'], ['lock', 'Lock screen and pop-ups', 'App info → Other permissions → “Show on Lock screen” and “Display pop-up windows while running in the background”.', 'openAppSettings']],
    vivo: [['auto', 'Autostart', 'Switch BrainSkillz on.', 'openAutoStartSettings'], ['batt', 'Background power', 'Settings → Battery → Background power consumption → BrainSkillz: allow.', 'openAppSettings'], ['lock', 'Lock screen and pop-ups', 'Notification settings: switch on Lock screen and Banner.', 'openChannelSettings']],
    samsung: [['batt', 'Never sleeping', 'Settings → Battery → Background usage limits: remove BrainSkillz from “Sleeping apps” and “Deep sleeping apps”.', 'openAppSettings'], ['lock', 'Lock screen', 'Notification settings: show on the lock screen.', 'openChannelSettings']],
    other: [['auto', 'Background and auto-start', 'Allow BrainSkillz to run in the background and start by itself.', 'openAutoStartSettings']],
  };
  const stepsFor = (brand) => BRAND_STEPS[brand] || BRAND_STEPS.other;
  let setupSt = null, setupSheet = null;
  async function readSetup() { try { setupSt = await nat('checkSetup'); } catch (e) { setupSt = null; } return setupSt; }
  const allGood = (s) => !!s && s.notifications && s.fullScreen && s.battery;
  /** Opens a phone screen; an older app that lacks it says so. */
  async function openPhone(name) {
    try { await nat(name); } catch (e) { const B = window.BS; if (B && B.toast) B.toast('Install the newest BrainSkillz app to open this.'); }
  }
  async function fixNotifications(s) {
    if (s.allowed === true) return openPhone('openChannelSettings');                     // allowed, but the alert channel was turned down
    try { const r = await nat('requestNotifications'); if (r && !r.granted) await openPhone('openAppSettings'); } catch (e) { /* ignore */ }
  }
  /** What the phone reports -> the rows of the checklist. */
  function checks(s) {
    const list = [
      { key: 'notif', label: 'Notifications', ok: !!s.notifications, note: s.notifications ? '' : (s.allowed ? '“Challenge alerts” is switched off or set too low.' : 'The alert cannot appear without them.'), fix: () => fixNotifications(s) },
      { key: 'full', label: 'Full-screen allowed', ok: !!s.fullScreen, note: s.fullScreen ? '' : 'Without it only a small banner shows on the lock screen.', fix: () => openPhone('openFullScreenSettings') },
      { key: 'battery', label: 'Battery unrestricted', ok: !!s.battery, note: s.battery ? '' : 'The phone may put the app to sleep and miss the alert.', fix: async () => { try { await nat('requestBatteryExemption'); } catch (e) { /* ignore */ } } },
    ];
    if (s.alarmMax > 0) {
      const pct = Math.round((100 * s.alarmVolume) / s.alarmMax);
      list.push({ key: 'volume', label: 'Alarm volume: ' + pct + '%', ok: pct >= 30, note: 'The alert starts here (at least 30%), climbs to 100% in 20 s, then puts it back.', fix: () => openPhone('openSoundSettings') });
    }
    if (typeof s.overlay === 'boolean') list.push({ key: 'overlay', label: 'Pop-up over other apps', ok: s.overlay, note: 'Optional: fills the screen even while you are using the phone. Greyed out? App info → ⋮ → Allow restricted settings.', fix: () => openPhone('openOverlaySettings') });
    if (typeof s.dnd === 'boolean') list.push({ key: 'dnd', label: 'Do Not Disturb access', ok: s.dnd, note: 'Optional: for a strict Do Not Disturb that also silences alarms.', fix: () => openPhone('openDndSettings') });
    return list;
  }
  function checkRows(s, after) {
    if (!s) return [h('div', { class: 'rchk' }, h('div', { class: 'rchk-t' }, h('small', {}, 'The phone did not answer. Close this and try again.')))];
    return checks(s).map((c) => h('div', { class: 'rchk', 'data-check': c.key, 'data-ok': c.ok ? '1' : '0' },
      h('span', { class: 'rchk-m', 'aria-label': c.ok ? 'OK' : 'Needs fixing' }, c.ok ? '✓' : '✗'),
      h('div', { class: 'rchk-t' }, h('b', {}, c.label), c.note ? h('small', {}, c.note) : null),
      c.ok ? null : h('button', { class: 'rchk-fix', type: 'button', 'data-act': 'fix-' + c.key, onclick: async () => { await c.fix(); await readSetup(); if (after) after(); } }, 'Fix')));
  }
  /** "Test challenge alert": goes through the server like a real one. Missing full-screen permission is dealt with first. */
  async function testAlert() {
    if (isNative) {
      const s = await readSetup();
      if (s && !s.fullScreen) { toast('Allow full-screen alerts first, then test again.'); await openPhone('openFullScreenSettings'); return false; }
    }
    try { await ring(true); return true; } catch (e) { return false; }                       // ring() already said what went wrong
  }
  const toast = (text) => { if (MC.stealth && MC.stealth.isChat()) u.toast(text); else if (window.BS && window.BS.toast) window.BS.toast(text); };
  async function openSetup() {
    const B = window.BS;
    if (!isNative) { if (B && B.toast) B.toast('This is set up in the Android app.'); return; }
    if (!B || !B.ui) return;
    await readSetup();
    if (setupSheet && !setupSheet.closed) setupSheet.close();
    const onVis = async () => { if (!document.hidden && setupSheet && !setupSheet.closed) { await readSetup(); draw(); } };
    setupSheet = B.ui.dialog({ title: 'Challenge alerts', kind: 'deep', body: [], onClose: () => { document.removeEventListener('visibilitychange', onVis); } });
    document.addEventListener('visibilitychange', onVis);
    const wide = (label, act, fn) => B.h('button', { class: 'g-ob g-dok wide', type: 'button', 'data-act': act, onclick: fn }, label);
    function draw() {
      const s = setupSt, steps = stepsFor(s && s.brand), top = setupSheet.body.scrollTop;
      setupSheet.body.replaceChildren(...[
        B.h('div', { class: 'g-rows' },
          B.h('div', { class: 'g-row flat' }, B.h('small', {}, 'So a challenge alert can ring this phone, even locked or asleep.')),
          ...checkRows(s, draw),
          B.h('div', { class: 'g-row flat' }, B.h('small', {}, 'Your phone also has its own switches. Check each once:')),
          ...steps.map(([key, title, sub, method]) => B.h('button', { class: 'g-row', type: 'button', 'data-act': 'setup-' + key, onclick: () => openPhone(method) }, B.h('b', {}, title + ' — Open'), B.h('small', {}, sub)))),
        wide('Test challenge alert', 'setup-test', async () => { if (await testAlert()) toast('Test alert on its way.'); else draw(); }),
        s && s.alarmMax > 0 ? wide('Test on lock screen (10 s)', 'setup-locktest', async () => { try { await nat('testLater', { seconds: 10 }); toast('Lock the phone now. It rings in 10 seconds.'); } catch (e) { toast('Could not start the test.'); } }) : null,
        wide(allGood(s) ? 'Done' : 'Later', 'setup-done', () => { MC.LS.set(SEEN, 1); setupSheet.close(); }),
      ].filter(Boolean));
      setupSheet.body.scrollTop = top;
    }
    draw();
  }
  /** Game Settings > "Test challenge alert": the checklist on screen, and the test on its way. */
  async function openTest() { await openSetup(); if (await testAlert()) toast('Test alert on its way.'); }
  /** Once, after signing in inside the app: offer the setup if something is missing. (A new key: asked again after the 7.2.1 update.) */
  const SEEN = 'mychat.ringsetup2';
  let offered = false;
  async function offerSetupOnce() {
    if (!isNative || offered || MC.LS.get(SEEN, 0)) return;
    offered = true;
    const s = await readSetup(); if (!s || allGood(s)) { MC.LS.set(SEEN, 1); return; }
    const calm = () => MC.stealth && MC.stealth.state() === 'decoy' && !(window.BS && window.BS.play && window.BS.play.active());      // never over a game
    setTimeout(() => { if (calm()) openSetup(); else offered = false; }, 1500);
  }

  // ================= Settings rows (inside the chat) =================
  function settingsRows(btn) {
    const rows = [
      h('div', { class: 'set-sec' }, 'Challenge alerts'),
      h('div', { class: 'muted small pad' }, 'The button in the chat header sends a loud challenge alert to the other phone, even when it is asleep. Max one every 30 seconds. All setup steps are on the game screen: Settings, Challenge alerts.'),
      btn('meteor', 'Test challenge alert', 'Sends an alert to this account’s own devices to check everything works', async () => { if (await testAlert()) u.toast('Test alert sent'); }),
    ];
    if (isNative) {
      const box = h('div', { class: 'rchk-list' });
      const fill = async () => { const s = await readSetup(); box.replaceChildren(...checkRows(s, fill)); };
      rows.push(box); fill();
    }
    return rows;
  }
  // Notifications switch inside the app = the native permission + the quiet "new star" alert (FCM)
  const star = {
    supported: isNative,
    async get() { try { const s = await nat('checkSetup'); const a = await nat('getStarAlerts'); return !!(s.notifications && a.on); } catch (e) { return false; } },
    async set(on) { try { if (on) { const r = await nat('requestNotifications'); if (!r.granted) { u.toast('Allow notifications in the phone settings'); try { await nat('openAppSettings'); } catch (e) { /* ignore */ } return false; } } await nat('setStarAlerts', { on: !!on }); return !!on; } catch (e) { return false; } },
  };

  // a tap on a web-push ring notification (sw.js) opens the app and tells the page
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {}; if (d.t === 'ring-open' && d.id && /^[a-f0-9]{32}$/.test(d.ack || '') && Date.now() - (d.ts || 0) < RING_MS) show({ id: d.id, ack: d.ack });
  });

  MC.ring = { isNative, ring, show, dismiss, later: () => { if (cur) { decline(); return true; } return false; }, openSetup, openTest, offerSetupOnce, settingsRows, star, register, token: () => fcmToken, address, forgetDevice, setStatus, _state: () => ({ cur, coolLeft, tone: !!tone }) };
})();
