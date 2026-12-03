/* BrainSkillz: boot. The game opens straight away (no login wall). A saved login (valid until midnight IST) reconnects in the background. */
(function () {
  const MC = window.MC;
  const core = MC.core;
  const BS = window.BS;
  const $ = (id) => document.getElementById(id);

  async function boot() {
    core.applyTheme();
    MC.cr.purgeLegacy();                       // remove the old token/key format from earlier versions
    let flash = null;
    try { flash = sessionStorage.getItem('mychat.flash'); sessionStorage.removeItem('mychat.flash'); } catch (e) { /* ignore */ }
    const t0 = Date.now();
    BS.ui.init();
    MC.stealth.begin();
    MC.showScreen('game');
    BS.ui.refresh();
    let st = 'none';
    try { st = await core.restore(); } catch (e) { st = 'none'; }
    const wait = Math.max(0, 480 - (Date.now() - t0));
    setTimeout(() => {
      const sp = $('bs-splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 380); }
      if (flash) BS.toast(flash, 4200);
      else if (st === 'expired') BS.toast('A new day has started. Sign in again to sync.', 4200);
    }, wait);
    if (st === 'ok') BS.ui.afterSignIn(false);
    window.__bsBooted = true;
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  boot();
})();
