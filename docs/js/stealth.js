/* BrainSkillz: Stealth Mode.
 * The app opens on the game. The private chat is behind Settings > Redeem code (only when signed in): the code typed there is also the
 * end-to-end key (Argon2id in a worker, never sent, saved or logged; only a throw-away in-memory check exists for re-unlocking).
 *  - The private area (#app) is removed from the page whenever the game is showing, so no message exists in the DOM.
 *  - It hides again on: the controller button in the chat header, Back, app switch, tab hidden, screen off, window blur, shake, or a
 *    3 second press on the header / empty conversation background (a progress ring shows while pressing).
 *    Every one of these lands in the middle of a mini-game (BS.play.startMidway), as if it had been played all along. */
(function () {
  const MC = window.MC;
  const { u } = MC;
  const S = MC.S;
  const core = MC.core;
  const $ = (id) => document.getElementById(id);

  let state = 'off';                    // 'off' | 'decoy' (= the game is showing) | 'chat'
  let bound = false, holdUntil = 0, holdTimer = 0, rid = 0;
  const reducedMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const BSx = () => window.BS || null;

  /** Light/Dark changed (or Auto crossed 6 AM / 7 PM) while the game is showing. */
  function themeChanged() { if (state === 'decoy' && BSx() && BSx().ui) BSx().ui.refresh(); }

  function showGame(midway) {
    state = 'decoy';
    MC.showScreen('game');
    const g = $('game');
    if (g) g.classList.remove('leaving');
    const B = BSx();
    if (B && B.ui) { if (midway && B.play && B.play.startMidway) B.play.startMidway(); else B.ui.refresh(); }      // same task: no frame in between
    if (B && B.audio) B.audio.music(true);
    core.sendVis();
    coverOff();                                               // (Android app) the game is drawn: the native cover may go
  }

  // ---------- state changes ----------
  function begin() {
    if (!bound) bind();
    MC.ui.park();
    if (state === 'off') state = 'decoy';
    enableShake();                // listen at once: where motion needs a permission (iPhone) nothing arrives until it is given;
                                  // Chrome also has that function now but delivers motion anyway, so waiting for it would kill shake
  }
  /** The code was right: the private area is built underneath, the game fades out, the chat fades in. */
  function reveal() {
    if (state !== 'decoy' || document.hidden) return;
    state = 'chat';
    const my = ++rid, g = $('game');
    const B = BSx(); if (B) { if (B.play && B.play.reset) B.play.reset(); if (B.ui) B.ui.closeAll(); if (B.audio) B.audio.music(false); }
    MC.ui.start({ keepDecoy: true });
    core.sendVis();
    const finish = () => { if (my !== rid || state !== 'chat') return; if (g) g.classList.remove('leaving'); MC.showScreen('app'); };
    if (reducedMotion() || !g) { finish(); return; }
    u.haptic([14, 30, 10]);
    g.classList.add('leaving');
    setTimeout(finish, 260);
  }
  function hide(reason) {
    if (state !== 'chat') return;
    rid++;
    MC.ui.sleep();                               // synchronous: the private area is gone from the page first
    if (MC.fx) MC.fx.clear();
    clearTimeout(holdTimer); cancelHold(); holdUntil = 0;
    showGame(true);
  }
  function autoHide() {
    if (state !== 'chat') return;
    if (Date.now() < holdUntil) { document.body.classList.add('privacy'); return; }   // a file picker / mic prompt is open: blur only
    hide('away');
  }
  // ---- Android app shell: it covers the screen with a native cover (game colour) while the app is away. We lock FIRST (synchronously), and only
  //      tell it "the game is drawn" two frames after the chat is gone, so the chat is never on screen, not even for one frame. ----
  const nativeP = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.GalaxyRing) || null;
  let coverReq = 0;
  function coverOff() {
    const my = ++coverReq;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (my !== coverReq || state === 'chat' && !document.hidden && !holdActive()) return;     // never uncover a chat that is open
      const p = nativeP(); if (p && p.coverOff) { try { p.coverOff({ theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light' }); } catch (e) { /* ignore */ } }
    }));
  }
  const holdActive = () => Date.now() < holdUntil;
  // cold start (the game is drawn): uncover shortly after the page has loaded
  window.addEventListener('load', () => setTimeout(coverOff, 700));
  window.__gxAway = () => { autoHide(); };                       // called by the app shell the moment the app leaves the screen
  window.__gxBack = () => { autoHide(); coverOff(); };            // ...and when it comes back: lock, then ask to uncover
  /** Call before opening something that makes the browser blur the page (file picker, camera, mic prompt). */
  function hold(ms) {
    holdUntil = Date.now() + ms;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { if (state === 'chat' && (document.hidden || !document.hasFocus())) hide('away'); }, ms + 80);
  }
  function release() {
    holdUntil = 0; clearTimeout(holdTimer);
    document.body.classList.remove('privacy');
    if (state === 'chat' && document.hidden) hide('away');
  }

  function unread() { /* nothing to show on the game: an unread count would give the chat away */ }

  /** Settings > Redeem code. -> 'ok' | 'wrong' | 'offline'. `wanted()` is false when the person backed out while it was checking. */
  let redeeming = false;
  async function redeem(code, wanted) {
    if (state !== 'decoy' || redeeming || !code) return 'wrong';
    if (!S.running) return 'offline';
    redeeming = true;
    try {
      const res = await core.tryUnlock(code);
      if (res === 'ok') { if (state === 'decoy' && (!wanted || wanted())) reveal(); return 'ok'; }
      return 'wrong';
    } catch (e) { return 'offline'; }
    finally { redeeming = false; }
  }

  // ---------- shake ----------
  let shakeOn = false, lx, ly, lz, hits = [], cool = 0, motionAsked = false;
  const needsMotionPermission = () => (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') || (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function');
  function onMotion(e) {
    if (state !== 'chat' || !S.settings.shake) return;
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || a.x == null) return;
    const now = Date.now();
    if (lx !== undefined) {
      const d = Math.abs(a.x - lx) + Math.abs(a.y - ly) + Math.abs(a.z - lz);
      if (d > 28 && now > cool) {
        if (!hits.length || now - hits[hits.length - 1] > 55) hits.push(now);
        hits = hits.filter((t) => now - t < 1100);
        if (hits.length >= 4) { hits = []; cool = now + 2500; u.haptic([40, 40, 40]); hide('panic'); }
      }
    }
    lx = a.x; ly = a.y; lz = a.z;
  }
  function enableShake() { if (shakeOn || typeof window.DeviceMotionEvent === 'undefined') return; shakeOn = true; window.addEventListener('devicemotion', onMotion); }
  /** iPhone needs a tap to allow motion (shake to hide). Safe to call from any tap/click handler; asks at most once per page load. */
  async function askMotion() {
    if (!needsMotionPermission()) { enableShake(); return 'granted'; }
    if (motionAsked && shakeOn) return 'granted';
    motionAsked = true;
    try {
      const M = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' ? DeviceMotionEvent : DeviceOrientationEvent;
      const r = await M.requestPermission();
      if (r === 'granted') enableShake();
      return r;
    } catch (e) { motionAsked = false; return 'denied'; }
  }

  // ---------- 3 second press on the header / empty background ----------
  // Phones: touch events (a finger wobbles, the browser may want a long-press menu; both are handled). Mouse: pointer events.
  // A ring fills while pressing; moving more than a little, lifting, a second finger or the browser taking over cancels it.
  const HOLD_MS = 3000, RING_AFTER = 350, WOBBLE = 26;
  let hp = null, ringEl = null;
  const inZone = (t) => !!(t && t.closest && (t.closest('.sb-head, .ch-head, .rail') || t.id === 'msgs' || t.id === 'msgs-wrap' || (t.classList && (t.classList.contains('row') || t.classList.contains('sep') || t.classList.contains('older')))));
  function ring() {
    if (ringEl) return ringEl;
    ringEl = document.createElement('div'); ringEl.className = 'hold-ring'; ringEl.setAttribute('aria-hidden', 'true');
    ringEl.innerHTML = '<svg viewBox="0 0 64 64"><circle class="trk" cx="32" cy="32" r="26"/><circle class="arc" cx="32" cy="32" r="26"/></svg>';
    document.body.append(ringEl); return ringEl;
  }
  function startHold(x, y) {
    cancelHold();
    hp = {
      x, y,
      t: setTimeout(() => { cancelHold(); u.haptic([30, 40, 30]); hide('panic'); }, HOLD_MS),
      rt: setTimeout(() => {
        const r = ring(), w = window.innerWidth;
        r.style.left = Math.max(8, Math.min(w - 72, x - 32)) + 'px'; r.style.top = Math.max(8, y - 92) + 'px';
        r.classList.remove('on'); void r.getBoundingClientRect(); r.classList.add('on'); u.haptic(5);
      }, RING_AFTER),
    };
  }
  function cancelHold() { if (hp) { clearTimeout(hp.t); clearTimeout(hp.rt); hp = null; } if (ringEl) ringEl.classList.remove('on'); }
  function moveHold(x, y) { if (hp && Math.hypot(x - hp.x, y - hp.y) > WOBBLE) cancelHold(); }

  // ---------- wiring ----------
  function bind() {
    bound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) autoHide();
      else {
        document.body.classList.remove('privacy');
        coverOff();
      }
    });
    window.addEventListener('pagehide', autoHide);
    window.addEventListener('blur', autoHide);
    window.addEventListener('freeze', autoHide);
    window.addEventListener('pageshow', (e) => { if (e.persisted) { autoHide(); coverOff(); } });

    // touch (phones, tablets)
    const T = { capture: true, passive: true };
    document.addEventListener('touchstart', (e) => {
      if (state !== 'chat') return;
      if (e.touches.length !== 1) { cancelHold(); return; }
      if (!inZone(e.target)) return;
      startHold(e.touches[0].clientX, e.touches[0].clientY);
    }, T);
    document.addEventListener('touchmove', (e) => { if (hp && e.touches.length) moveHold(e.touches[0].clientX, e.touches[0].clientY); }, T);
    ['touchend', 'touchcancel'].forEach((ev) => document.addEventListener(ev, cancelHold, T));
    // mouse
    document.addEventListener('pointerdown', (e) => { if (state === 'chat' && e.pointerType === 'mouse' && e.button === 0 && inZone(e.target)) startHold(e.clientX, e.clientY); }, true);
    document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') moveHold(e.clientX, e.clientY); }, true);
    document.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') cancelHold(); }, true);
    // a long press must never open the browser's own menu / text selection on the zone
    document.addEventListener('contextmenu', (e) => { if (state === 'chat' && (hp || (inZone(e.target) && !(e.target.closest && e.target.closest('.bubble'))))) e.preventDefault(); }, true);
    document.addEventListener('selectstart', (e) => { if (state === 'chat' && hp) e.preventDefault(); }, true);
  }

  MC.stealth = {
    begin, reveal, hide, hold, release, unread, askMotion, themeChanged, redeem, showGame,
    isChat: () => state === 'chat', state: () => state,
    needsMotionPermission, motionOn: () => shakeOn,
    holding: () => !!hp,
  };
})();
