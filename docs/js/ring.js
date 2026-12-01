/* Galaxy Relax: "Ring" (wake-up call).
 *  - Caller: the bell button in the chat header. Status shown: Ringing / Seen / Declined / No answer.
 *  - Receiver on the web / Windows: full-screen overlay + looping tone that grows louder over 10 s (tab open); a push with
 *    requireInteraction when the tab is closed (see sw.js).
 *  - Receiver inside the Android app: the NATIVE code rings (full-screen call screen, alarm volume, vibration). The web layer
 *    then stays quiet, so nothing rings twice. This file only talks to the native plugin ("GalaxyRing") for setup + FCM address.
 *  Stealth: every text here is the same disguised line. No names, no message text. */
(function () {
  const MC = window.MC, { u } = MC, S = MC.S, core = MC.core, api = MC.api;
  const h = u.h;
  const TXT = '🌙 Your star is calling';          // "🌙 Your star is calling"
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
  if (isNative) {
    api.on('state', (ok) => { if (ok) register(); });
    try { const p = plugin(); if (p && p.addListener) p.addListener('tokenRefresh', () => register()); } catch (e) { /* ignore */ }
  }

  // ================= looping tone (web) =================
  // Same idea as the Android "star" tone: a bright bell phrase, 4 s loop, volume rising over 10 s.
  let ac = null, tone = null;
  const NOTES = [659.25, 783.99, 880.0, 987.77, 1174.66, 987.77, 880.0, 783.99];
  function bell(ctx, dest, t0, f, g) {
    const parts = [[1, 1, 2.4], [2.76, 0.38, 4.2], [5.4, 0.16, 7]];
    for (const [r, a, dec] of parts) {
      const o = ctx.createOscillator(), gn = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * r;
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.linearRampToValueAtTime(g * a, t0 + 0.004); gn.gain.setTargetAtTime(0, t0 + 0.004, 1 / dec);
      o.connect(gn); gn.connect(dest); o.start(t0); o.stop(t0 + 1.9);
    }
    const b = ctx.createOscillator(), bg = ctx.createGain();     // body one octave below
    b.type = 'sine'; b.frequency.value = f / 2; bg.gain.setValueAtTime(0.0001, t0); bg.gain.linearRampToValueAtTime(g * 0.5, t0 + 0.004); bg.gain.setTargetAtTime(0, t0 + 0.004, 1 / 3);
    b.connect(bg); bg.connect(dest); b.start(t0); b.stop(t0 + 1.9);
  }
  function startTone() {
    stopTone();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (!ac || ac.state === 'closed') ac = new AC(); ac.resume && ac.resume(); } catch (e) { return; }
    const ctx = ac, master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
    master.gain.setValueAtTime(0.1, ctx.currentTime); master.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 10);   // louder over 10 s
    master.connect(comp); comp.connect(ctx.destination);
    let next = ctx.currentTime + 0.05;
    const phrase = (t) => {
      NOTES.forEach((f, i) => bell(ctx, master, t + i * 0.22, f, 0.5));
      for (let k = 0; k < 3; k++) { const tt = t + 2.0 + k * 0.55; bell(ctx, master, tt, 659.25, 0.55); bell(ctx, master, tt, 987.77, 0.42); bell(ctx, master, tt, 1318.51, 0.36); }
    };
    phrase(next); next += 4;
    const timer = setInterval(() => { if (next - ctx.currentTime < 1.2) { phrase(next); next += 4; } }, 400);
    const vib = setInterval(() => u.haptic([500, 250, 500, 250, 900]), 3000); u.haptic([500, 250, 500, 250, 900]);
    tone = { master, ctx, timer, vib };
  }
  function stopTone() {
    if (!tone) return;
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
    const ov = h('div', { id: 'ring-ov', class: 'ring-ov', role: 'alertdialog', 'aria-label': TXT },
      h('div', { class: 'ring-orb' }, h('span', { class: 'ring-wave' }), h('span', { class: 'ring-wave w2' }), h('span', { html: u.ic('bellRing'), class: 'ring-ic' })),
      h('div', { class: 'ring-title' }, TXT),
      h('div', { class: 'ring-sub' }, 'Answer to wake up'),
      h('div', { class: 'ring-btns' },
        h('button', { class: 'ring-btn decline', type: 'button', onclick: decline }, h('span', { html: u.ic('close') }), h('b', {}, 'Decline')),
        h('button', { class: 'ring-btn answer', type: 'button', onclick: answer }, h('span', { html: u.ic('bellRing') }), h('b', {}, 'Answer'))));
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    document.addEventListener('keydown', onKey, true);
    startTone();
    ack('seen');                                              // the caller sees "Seen"
  }

  // ================= calling: header button + status =================
  const COOL = 30;
  let coolT = 0, coolLeft = 0, curRing = '', statusT = 0;
  const $ = (id) => document.getElementById(id);
  const LABEL = { ringing: 'Ringing…', seen: 'Seen', answered: 'Answered', declined: 'Declined', missed: 'No answer' };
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
    b.title = coolLeft > 0 ? 'Wait ' + coolLeft + ' s' : 'Ring';
    let n = b.querySelector('.cd'); if (coolLeft > 0) { if (!n) { n = h('b', { class: 'cd' }); b.append(n); } n.textContent = String(coolLeft); } else if (n) n.remove();
  }
  function startCool(sec) {
    clearInterval(coolT); coolLeft = Math.max(1, Math.ceil(sec)); renderBtn();
    coolT = setInterval(() => { coolLeft--; renderBtn(); if (coolLeft <= 0) clearInterval(coolT); }, 1000);
  }
  async function ring(test) {
    if (coolLeft > 0 && !test) return u.toast('Please wait ' + coolLeft + ' s before ringing again');
    u.haptic(12);
    try {
      const r = await api.call('ring', test ? { test: true } : {});
      curRing = r.ring.id; setStatus(LABEL.ringing, 'ringing');
      if (!test) startCool(r.ring.cooldown || COOL);
      return r;
    } catch (e) {
      if (e.code === 'too_soon' || e.code === 'too_many') { if (!test) startCool(e.retryIn || COOL); u.toast(e.code === 'too_soon' ? 'Please wait a little before ringing again' : e.message); }
      else if (e.code === 'no_peer') u.toast('There is nobody to ring yet');
      else u.toast(e.code === 'network' ? 'No connection. Try again.' : (e.message || 'Could not ring'));
      throw e;
    }
  }
  api.on('ring', (d) => { if (!isNative) show(d); });                 // inside the Android app the native code rings
  api.on('ringstop', (d) => { if (cur && d && d.id === cur.id) dismiss(); });
  api.on('ringstate', (d) => { if (!d || !LABEL[d.state]) return; if (d.id !== curRing && d.state === 'ringing') curRing = d.id; if (d.id === curRing) setStatus(LABEL[d.state], d.state); });

  // ================= Android setup wizard =================
  const BRAND_GUIDE = {
    realme: 'Settings → Apps → App management → Galaxy Relax → Battery usage: allow background activity and allow auto-launch.',
    oppo: 'Settings → Apps → App management → Galaxy Relax → Battery usage: allow background activity and allow auto-launch.',
    oneplus: 'Settings → Apps → App management → Galaxy Relax → Battery usage: choose "Allow background activity". Also lock the app in Recents (tap the app card, then the lock).',
    xiaomi: 'Settings → Apps → Manage apps → Galaxy Relax: turn on Autostart and set Battery saver to "No restrictions".',
    vivo: 'Settings → Battery → Background power consumption → Galaxy Relax: allow. Also enable Autostart.',
    samsung: 'Settings → Battery → Background usage limits: remove Galaxy Relax from "Sleeping apps" and "Deep sleeping apps".',
    other: 'Open the phone’s battery or app settings and allow Galaxy Relax to run in the background and start by itself.',
  };
  const guideFor = (brand) => BRAND_GUIDE[brand] || BRAND_GUIDE.other;
  let setupEl = null, setupSt = null;
  async function readSetup() { try { setupSt = await nat('checkSetup'); } catch (e) { setupSt = null; } return setupSt; }
  const allGood = (s) => !!s && s.notifications && s.fullScreen && s.battery;
  async function openSetup() {
    if (!isNative) return u.toast('This is set up in the Android app');
    if (setupEl) setupEl.remove();
    await readSetup();
    const sheet = h('div', { class: 'ring-setup', role: 'dialog', 'aria-label': 'Wake-up calls' });
    setupEl = sheet; document.body.append(sheet);
    const close = () => { sheet.remove(); if (setupEl === sheet) setupEl = null; document.removeEventListener('visibilitychange', onVis); };
    const onVis = async () => { if (!document.hidden && setupEl === sheet) { await readSetup(); draw(); } };
    document.addEventListener('visibilitychange', onVis);
    const step = (n, title, sub, ok, label, fn) => h('div', { class: 'rs-step' + (ok ? ' ok' : '') },
      h('div', { class: 'rs-n' }, ok ? '✓' : String(n)),
      h('div', { class: 'rs-t' }, h('b', {}, title), h('div', { class: 'muted small' }, sub)),
      ok ? h('span', { class: 'rs-done' }, 'Done') : h('button', { class: 'rs-fix', type: 'button', onclick: fn }, label));
    function draw() {
      const s = setupSt || {};
      sheet.replaceChildren(h('div', { class: 'rs-card' },
        h('div', { class: 'rs-head' }, h('span', { html: u.ic('bellRing') }), h('b', {}, 'Set up wake-up calls')),
        h('div', { class: 'muted small rs-lead' }, 'So this phone can ring like a real call, even when it is locked or asleep. Do each step once.'),
        step(1, 'Notifications', 'Lets the call and alerts appear.', !!s.notifications, 'Allow', async () => { try { await nat('requestNotifications'); } catch (e) { /* ignore */ } await readSetup(); draw(); }),
        step(2, 'Full-screen calls', 'Lets the call screen open over the lock screen (Android 14+).', !!s.fullScreen, 'Open settings', async () => { try { await nat('openFullScreenSettings'); } catch (e) { /* ignore */ } }),
        step(3, 'Battery: no limits', 'Stops the phone from putting the app to sleep.', !!s.battery, 'Allow', async () => { try { await nat('requestBatteryExemption'); } catch (e) { /* ignore */ } await readSetup(); draw(); }),
        h('div', { class: 'rs-step rs-brand' },
          h('div', { class: 'rs-n' }, '4'),
          h('div', { class: 'rs-t' }, h('b', {}, 'Auto-start / background'), h('div', { class: 'muted small' }, guideFor(s.brand))),
          h('button', { class: 'rs-fix', type: 'button', onclick: async () => { try { await nat('openAutoStartSettings'); } catch (e) { /* ignore */ } } }, 'Open settings')),
        h('div', { class: 'muted small rs-lead' }, 'Tip: set the Alarm volume of the phone high. The call rings on the alarm volume, even in silent mode.'),
        h('div', { class: 'rs-actions' },
          h('button', { class: 'rs-test', type: 'button', onclick: async () => { try { await ring(true); u.toast('Ringing this phone in a moment…'); } catch (e) { /* toast shown */ } } }, 'Ring test'),
          h('button', { class: 'rs-close', type: 'button', onclick: () => { MC.LS.set('mychat.ringsetup', 1); close(); } }, allGood(s) ? 'Done' : 'Later'))));
    }
    draw();
  }
  /** Once, after the first unlock inside the app: offer the setup if something is missing. */
  let offered = false;
  async function offerSetupOnce() {
    if (!isNative || offered || MC.LS.get('mychat.ringsetup', 0)) return;
    offered = true;
    const s = await readSetup(); if (!s || allGood(s)) { MC.LS.set('mychat.ringsetup', 1); return; }
    setTimeout(() => { if (MC.stealth && MC.stealth.isChat && MC.stealth.isChat()) openSetup(); else offered = false; }, 1500);
  }

  // ================= Settings rows =================
  function settingsRows(btn) {
    const rows = [
      h('div', { class: 'set-sec' }, 'Wake-up calls'),
      h('div', { class: 'muted small pad' }, 'The bell in the chat rings the other phone like a call, even when it is asleep. Max one ring every 30 seconds.'),
    ];
    if (isNative) rows.push(btn('bellRing', 'Set up wake-up calls', 'Permissions: notifications, full-screen call, battery, auto-start', () => openSetup()));
    rows.push(btn('bell', 'Ring test', 'Rings this account’s own devices to check everything works', async () => { try { await ring(true); u.toast('Ring test sent'); } catch (e) { /* toast shown */ } }));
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

  MC.ring = { isNative, ring, show, dismiss, openSetup, offerSetupOnce, settingsRows, star, register, token: () => fcmToken, setStatus, _state: () => ({ cur, coolLeft, tone: !!tone }) };
})();
