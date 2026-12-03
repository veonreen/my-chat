/* One-off patch used while building v5 (app.js: day session, relock, 30-minute clearing). Safe to delete. */
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'docs', 'js', 'app.js');
let s = fs.readFileSync(f, 'utf8');
const r = (a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a.slice(0, 80)); s = s.replace(a, () => b); };

// ---- state ----
r("replyTo: null, editing: null, drafts: {}, searchQ: '', typingAt: 0,", "replyTo: null, editing: null, drafts: {}, searchQ: '', typingAt: 0,\n    exp: 0, cleared: new Set(), dirty: false, hidden: {},");

// ---- login lasts until midnight IST, stored encrypted on the device ----
r(`  // - The login session token lives only in memory (api.token): closing the app = log in again.
  // - There is NO stored key at all. The unlock code typed in the night sky is stretched with Argon2id into the AES key,
  //   and that key lives only in memory (S.key). Lock, reload and logout forget it.
  const LOCK_AFTER_MS = 60 * 1000;

  function afterAuth(r) {
    api.token = r.token;
    S.uid = r.uid; S.ksalt = r.ksalt || ''; S.kc = r.kc || ''; S.kver = r.kver || 0;
    S.me = { uid: r.uid, username: r.me.username, name: r.me.username, about: '', photo: '' };
    S.key = null; S.verifier = null;
    return 'ok';
  }`, `  // - The login lasts until midnight (IST). The session token is kept on this device, sealed with a non-extractable key
  //   (see crypto.js), so the rest of the day the app opens straight onto the sky.
  // - There is NO stored key at all. The unlock code typed in the night sky is stretched with Argon2id into the AES key,
  //   and that key lives only in memory (S.key). Lock, reload and logout forget it.
  let dayTimer = 0;
  function dayEndTimer() {
    clearTimeout(dayTimer);
    if (!S.exp) return;
    const ms = S.exp - Date.now();
    if (ms <= 0) return forceLogout('A new day has started. Please log in again.');
    dayTimer = setTimeout(dayEndTimer, Math.min(ms + 500, 2147000000));
  }

  function afterAuth(r) {
    api.token = r.token;
    S.uid = r.uid; S.ksalt = r.ksalt || ''; S.kc = r.kc || ''; S.kver = r.kver || 0; S.exp = r.exp || 0;
    S.me = { uid: r.uid, username: r.me.username, name: r.me.username, about: '', photo: '' };
    S.key = null; S.verifier = null;
    if (r.exp) C.saveSession({ token: r.token, exp: r.exp, uid: r.uid, username: r.me.username });
    return 'ok';
  }`);

r(`  /** Only for the "Retry" button after a network error: if we are already logged in (in memory), carry on. */
  async function restore() { return api.token && S.uid ? 'ok' : 'none'; }`, `  /** Start of every page load: is there a login for today on this device? -> 'ok' | 'expired' | 'none' */
  async function restore() {
    if (api.token && S.uid) return 'ok';                 // "Try again" after a network error
    const rec = await C.loadSession();
    if (!rec || !rec.token) return 'none';
    if (!rec.exp || rec.exp <= Date.now() + 1000) { await C.clearSession(); return 'expired'; }
    api.token = rec.token; S.uid = rec.uid; S.exp = rec.exp;
    S.me = { uid: rec.uid, username: rec.username, name: rec.username, about: '', photo: '' };
    S.key = null; S.verifier = null;
    return 'ok';
  }`);

r(`  /** App lock: memory saaf (reload), server par session invalid par push subscription RAHEGI => notifications chalte rahenge. */
  function lock(msg, opts) {
    if (locking) return; locking = true;
    S.running = false;
    if (api.token && !(opts && opts.skipServer)) api.beacon('logout', { keepPush: true });
    api.disconnect(); api.token = null; S.key = null; S.verifier = null;
    flash(msg || 'Locked. Log in to continue.');
    location.reload();
  }
  const lockNow = () => lock('Locked. Log in to continue.');
  const forceLogout = (msg) => lock(msg || 'Your session has ended. Please log in again.', { skipServer: true });`, `  /** Lock: forget the key and everything decrypted (a reload empties the memory). The day login stays, so the app comes back
   *  on the sky and asks for the unlock code again. */
  function lock(msg) {
    if (locking) return; locking = true;
    S.running = false; clearTimeout(dayTimer);
    api.disconnect(); api.token = null; S.key = null; S.verifier = null;
    flash(msg);
    location.reload();
  }
  const lockNow = () => lock('');
  /** The login itself is over (new day, password changed elsewhere, server says no): forget it and ask for the login again. */
  function forceLogout(msg) {
    if (locking) return; locking = true;
    S.running = false; clearTimeout(dayTimer);
    C.clearSession().finally(() => { api.disconnect(); api.token = null; S.key = null; S.verifier = null; flash(msg || 'Your session has ended. Please log in again.'); location.reload(); });
  }
  /** Same login, but the key is no longer valid (the unlock code was changed on the other phone). */
  const relock = (msg) => lock(msg);`);

r(`  async function logout() {
    S.running = false;`, `  async function logout() {
    S.running = false; clearTimeout(dayTimer);`);

// ---- the old 1-minute auto-lock goes away; only the blur in the app switcher stays ----
const a = s.indexOf('  // ---- Auto-lock: background 1 min+ / sleep / app band ----');
const b = s.indexOf('  // ================= Sync & realtime (Socket.io) =================');
if (a < 0 || b < 0) throw new Error('auto-lock block not found');
s = s.slice(0, a) + `  // ---- Leaving the app: the private area hides itself (stealth.js); here only the blur for the app switcher, and the day check ----
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('privacy', document.hidden);
    if (!document.hidden && S.exp && Date.now() >= S.exp) forceLogout('A new day has started. Please log in again.');
  });

` + s.slice(b);

// ---- full sync resets the clearing bookkeeping ----
r(`    S.msgs.clear(); S.byId.clear();
    await mergeMsgs(r.msgs);`, `    S.msgs.clear(); S.byId.clear(); S.cleared.clear(); S.dirty = false; S.hidden = {};
    await mergeMsgs(r.msgs);`);

// ---- tombstones: a message cleared from this device is not brought back by a live update ----
r(`    await Promise.all(list.map(async (sm) => {
      let m = S.byId.get(sm.id);`, `    await Promise.all(list.map(async (sm) => {
      if (S.cleared.has(sm.id)) return;               // cleared from this device (still safe on the server)
      let m = S.byId.get(sm.id);`);

// ---- key change on the other phone: relock, keep the day login ----
r("if (S.key && d.kver !== S.kver) return forceLogout('The secret code was changed. Log in and type the new code.');", "if (S.key && d.kver !== S.kver) return relock('The unlock code was changed on the other phone. Type the new code.');");

// ---- 30-minute clearing ----
r(`  // ================= Sync & realtime (Socket.io) =================`, `  // ================= 30-minute clearing (this device only) =================
  // A message that has been SEEN is removed from this phone 30 minutes later: mine count from when the other person saw it (blue
  // tick, server sAt), theirs from when I saw it. Unseen messages never clear. "Removed" means gone from the screen and from
  // memory (decrypted text, thumbnails, picture URLs, audio); the server keeps everything, and typing the unlock code again
  // brings it all back with a fresh 30 minutes.
  const CLEAR_MS = 30 * 60 * 1000;
  const expiryOf = (m) => {
    if (m.status !== 2 || m.pending || m.failed || m.uploading) return 0;
    const base = Math.max(m.sAt || 0, m._shown || 0);
    return base ? base + CLEAR_MS : 0;
  };
  function freeMsg(m) {
    if (m._blob) { try { URL.revokeObjectURL(m._blob); } catch (e) { /* ignore */ } m._blob = null; }
    if (m._audio) { try { m._audio.pause(); } catch (e) { /* ignore */ } m._audio = null; }
    if (m.fileId && fileCache.has(m.fileId)) {
      const p = fileCache.get(m.fileId); fileCache.delete(m.fileId);
      p.then((url) => { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }).catch(() => {});
    }
    m.t = ''; m.rp = null; m.f = null; m._pl = ''; m.rx = {}; m._rawReacts = null;
  }
  function dropMsg(m) {
    S.cleared.add(m.id); S.byId.delete(m.id);
    const a = S.msgs.get(peerOf(m)); if (a) { const i = a.indexOf(m); if (i >= 0) a.splice(i, 1); }
    freeMsg(m);
    if (MC.ui && MC.ui.forget) MC.ui.forget(m.id);
  }
  let purging = false, purgeT = 0;
  async function purgeExpired() {
    if (!S.running || purging || document.querySelector('.lightbox')) return;
    const now = Date.now(), gone = [];
    for (const m of S.byId.values()) { const e = expiryOf(m); if (e && now >= e) gone.push(m); }
    if (!gone.length) return;
    purging = true;
    try {
      if (MC.ui && MC.ui.ready && MC.ui.vanish) await MC.ui.vanish(gone.map((m) => m.id));
      for (const m of gone) { const peer = peerOf(m); S.more[peer] = false; S.hidden[peer] = true; dropMsg(m); }
      S.dirty = true;
      refreshUI();
    } finally { purging = false; }
  }
  /** The unlock code was just typed (or re-typed): bring back what was cleared, and start a fresh 30 minutes for everything shown. */
  async function freshStart() {
    if (S.dirty) {
      try {
        S.cleared.clear();
        const r = await api.call('sync', {}, { timeout: 40000 });
        await mergeMsgs(r.msgs);
        S.since = Math.max(S.since, r.maxUpd || 0);
        for (const p of S.users.keys()) if (p !== S.uid) S.more[p] = (S.msgs.get(p) || []).length >= 1;
        S.hidden = {}; S.dirty = false;
      } catch (e) { /* offline: show what is here; the next unlock tries again */ }
    }
    const now = Date.now();
    for (const m of S.byId.values()) m._shown = now;
  }

  // ================= Sync & realtime (Socket.io) =================`);

r(`    await fullSync();
    S.running = true;
    MC.stealth.begin();`, `    await fullSync();
    S.running = true;
    dayEndTimer();
    if (!purgeT) purgeT = setInterval(purgeExpired, 10000);
    MC.stealth.begin();`);

r("login, signup, restore, logout, forceLogout, lockNow, changePassword, startApp, afterAuth,", "login, signup, restore, logout, forceLogout, lockNow, changePassword, startApp, afterAuth, freshStart, purgeExpired,");

fs.writeFileSync(f, s);
console.log('app.js patched');
