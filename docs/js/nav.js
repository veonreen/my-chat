/* BrainSkillz: Back. One rule for the Android back button, the browser's back button and (in the game) Escape:
 * one screen back; open dialogs close first.
 *  - In the private area: hide it at once and land mid-game (MC.stealth.hide), whatever is open there.
 *  - In the game: tutorial / dialog -> mini-game -> level list -> Home (BS.ui.back).
 *  - On Home: the first Back only says so, a second one within 2 seconds leaves.
 * Android app: Capacitor's App plugin ("backButton"). Browser: one spare history entry is kept above the page; a Back that eats it
 * is handled here and the entry is put back. (It is added on the first tap or key press: browsers skip entries a page adds on its own.) */
(function () {
  const MC = window.MC, BS = window.BS;
  const EXIT_MS = 2000;
  const N = (BS.nav = {});
  let askedAt = 0, rearm = 0;

  /** -> 'done' (something went back), 'ask' (on Home: told the person), 'exit' (second Back in time) */
  N.back = function () {
    if (step()) { askedAt = 0; return 'done'; }
    if (askedAt && Date.now() - askedAt < EXIT_MS) { askedAt = 0; return 'exit'; }
    askedAt = Date.now();
    BS.toast('Press back again to exit', EXIT_MS);
    return 'ask';
  };
  function step() {
    if (MC.stealth.isChat()) { MC.stealth.hide('back'); return true; }
    if (MC.ring && MC.ring.later()) return true;                 // the full-screen challenge alert (web): Back = Later
    return BS.ui.back();
  }

  // ---------- Android app ----------
  const cap = window.Capacitor;
  const app = cap && cap.Plugins && cap.Plugins.App;
  const native = !!(app && app.addListener && (!cap.isNativePlatform || cap.isNativePlatform()));
  if (native) app.addListener('backButton', () => { if (N.back() === 'exit') app.exitApp(); });
  N.native = native;

  // ---------- browser ----------
  const armed = () => !!(history.state && history.state.bsTop);
  N.arm = function () {
    if (native || armed()) return;
    clearTimeout(rearm);
    try { history.pushState(Object.assign({}, history.state, { bsTop: 1 }), ''); } catch (e) { /* ignore */ }
  };
  if (!native) {
    // Using the page again means "I am staying". (Not the keys and mouse buttons that mean Back themselves.)
    const meansBack = (e) => (e.type === 'keydown' ? e.altKey || e.metaKey || ['Escape', 'Alt', 'Meta', 'BrowserBack'].includes(e.key) : e.type === 'pointerup' && e.button > 0);
    ['pointerup', 'keydown', 'click'].forEach((ev) => window.addEventListener(ev, (e) => { if (!meansBack(e)) { askedAt = 0; N.arm(); } }, true));
    window.addEventListener('popstate', () => {
      if (armed()) return;                                        // forward again onto the spare entry
      const r = N.back();
      if (r === 'done') N.arm();
      else if (r === 'ask') rearm = setTimeout(() => { askedAt = 0; N.arm(); }, EXIT_MS);      // meanwhile Back really leaves
      else history.back();
    });
  }
})();
