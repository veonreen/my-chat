/* Galaxy Relax: core logic: state, auth, E2EE data flow, realtime (Socket.io), sending, reactions */
(function () {
  const MC = window.MC;
  const { u, api } = MC;
  const C = MC.cr;

  const LS = (MC.LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  });

  const S = (MC.S = {
    uid: '', me: null, users: new Map(), rawUsers: [], key: null, verifier: null, ksalt: '', kc: '', kver: 0, pendingName: null,
    msgs: new Map(),          // peerUid -> [message] (sorted by ts)
    byId: new Map(),          // msgId -> message
    current: null,            // open chat peer uid
    since: 0, pv: '', peers: {}, more: {}, running: false, vapid: '', pushOn: false,
    settings: Object.assign({ theme: 'light', sound: true, notif: true, effects: true, shake: true }, LS.get('mychat.settings', {})),
    replyTo: null, editing: null, drafts: {}, searchQ: '', typingAt: 0,
    exp: 0, cleared: new Set(), dirty: false, hidden: {},
  });

  const EDIT_WINDOW = 15 * 60 * 1000;
  const MAX_FILE = 6 * 1024 * 1024;

  // ================= Theme: Light (default), Dark, Auto =================
  // Auto = Light from 6 AM to 7 PM, Dark at night.
  const THEMES = ['light', 'dark', 'auto'];
  const THEME_BAR = { light: '#F6F2EA', dark: '#14152B', game: '#EEEEEE' };
  const resolvedTheme = () => {
    const t = THEMES.includes(S.settings.theme) ? S.settings.theme : 'light';
    if (t !== 'auto') return t;
    const h = new Date().getHours();
    return h >= 6 && h < 19 ? 'light' : 'dark';
  };
  function applyTheme() {
    const r = resolvedTheme(), changed = document.documentElement.dataset.theme !== r;
    document.documentElement.dataset.theme = r;
    const meta = document.querySelector('meta[name=theme-color]');
    const g = document.getElementById('game');
    if (meta) meta.content = g && !g.classList.contains('hidden') ? THEME_BAR.game : THEME_BAR[r];      // the game is always light
    if (changed) { if (MC.ui && MC.ui.themeChanged) MC.ui.themeChanged(); if (MC.stealth && MC.stealth.themeChanged) MC.stealth.themeChanged(); }
  }
  const saveSettings = () => LS.set('mychat.settings', S.settings);
  function setTheme(t) { S.settings.theme = THEMES.includes(t) ? t : 'light'; saveSettings(); applyTheme(); }
  setInterval(() => { if (S.settings.theme === 'auto') applyTheme(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.settings.theme === 'auto') applyTheme(); });

  // ================= Helpers =================
  const peerOf = (m) => (m.from === S.uid ? m.to : m.from);
  const isActive = () => !document.hidden && document.hasFocus();
  const lastMsg = (peer) => { const a = S.msgs.get(peer); return a && a.length ? a[a.length - 1] : null; };
  const unreadCount = (peer) => {
    let n = 0;
    for (const m of S.msgs.get(peer) || []) if (m.to === S.uid && m.status < 2 && !m._seenLocal && !m.deleted) n++;
    return n;
  };
  const totalUnread = () => { let n = 0; for (const p of S.msgs.keys()) n += unreadCount(p); return n; };
  const canEdit = (m) => m.from === S.uid && m.type === 'text' && !m.deleted && !m.pending && !m.failed && Date.now() - m.ts < EDIT_WINDOW;
  const sortAll = () => { for (const a of S.msgs.values()) a.sort((x, y) => x.ts - y.ts || (x.id < y.id ? -1 : 1)); };
  const nextTs = (peer) => { const l = lastMsg(peer); return Math.max(Date.now(), l ? l.ts + 1 : 0); };
  const nameOf = (uid) => { const x = S.users.get(uid); return x ? x.name : 'Someone'; };

  function preview(m) {
    if (!m) return '';
    if (m.deleted) return m.from === S.uid ? 'You deleted this message' : 'This message was deleted';
    if (!m.dec) return 'Encrypted message';
    if (m.type === 'image') return m.t || 'Photo';
    if (m.type === 'file') return m.f && m.f.v ? 'Voice message' : (m.f ? m.f.n : 'Document');
    return m.t;
  }

  // Stealth: the tab/app title is always the app name and no unread badge is ever shown on the icon.
  function updateTitle() {
    document.title = 'BrainSkillz';
    try { if (navigator.clearAppBadge) navigator.clearAppBadge(); } catch (e) { /* ignore */ }
  }
  function refreshUI() {
    if (MC.stealth) MC.stealth.unread(totalUnread());       // decoy: the little star glows when something is unread
    if (!MC.ui || !MC.ui.ready) return;
    MC.ui.renderSidebar();
    MC.ui.chatChanged();
    MC.ui.updateStatus();
    updateTitle();
  }

  // ================= Decrypt =================
  // Before the unlock code is typed there is no key: messages are kept raw (m._locked) and decrypted right after unlock.
  async function decField(s, aad) {
    if (!s || !S.key) return '';
    try { return await C.decStr(S.key, s, aad); } catch (e) { return ''; }
  }
  async function decUser(raw) {
    return {
      uid: raw.uid, username: raw.username,
      name: (await decField(raw.nameEnc, raw.uid + ':name')) || raw.username,
      about: (await decField(raw.aboutEnc, raw.uid + ':about')) || '',
      photo: '',                                  // avatars are clean initials now; no photos
      lastSeen: raw.lastSeen, profUpd: raw.profUpd,
    };
  }
  async function setUsers(list) {
    S.rawUsers = list;
    const out = new Map();
    for (const raw of list) { const x = await decUser(raw); out.set(x.uid, x); }
    S.users = out;
    if (out.has(S.uid)) S.me = out.get(S.uid);
  }
  async function decodePayload(m) {
    if (m.deleted || !m._pl) { m.t = ''; m.rp = null; m.f = null; m.dec = true; m._locked = false; return; }
    if (!S.key) { m.t = ''; m.rp = null; m.f = null; m.dec = false; m._locked = true; return; }
    try {
      const o = JSON.parse(await C.decStr(S.key, m._pl, m.id));
      m.t = o.t || ''; m.rp = o.rp || null; m.f = o.f || null; m.dec = true;
    } catch (e) { m.t = ''; m.rp = null; m.f = null; m.dec = false; }
    m._locked = false;
  }
  /** reactions arrive as {uid: encryptedEmoji}; each is bound to (message id, reactor) so it cannot be moved */
  async function decReacts(m, enc) {
    const out = {};
    if (!S.key) return out;
    for (const uid of Object.keys(enc || {})) {
      try { const e = await C.decStr(S.key, enc[uid], m.id + ':rx:' + uid); if (e) out[uid] = e; } catch (err) { /* ignore a bad one */ }
    }
    return out;
  }
  async function mergeMsgs(list, live) {
    const added = [], reacted = [];
    await Promise.all(list.map(async (sm) => {
      if (S.cleared.has(sm.id)) return;               // cleared from this device (still safe on the server)
      let m = S.byId.get(sm.id);
      const isNew = !m;
      if (!m) { m = {}; S.byId.set(sm.id, m); }
      const same = m._pl === sm.payload && m.dec !== undefined && !m._locked === !!S.key;
      const before = m.rx || {};
      Object.assign(m, sm, { pending: false, failed: false, uploading: false });
      m._rawReacts = sm.reacts;
      m.rx = await decReacts(m, sm.reacts);
      if (live && !isNew) for (const uid of Object.keys(m.rx)) if (uid !== S.uid && m.rx[uid] !== before[uid]) reacted.push({ m, emoji: m.rx[uid] });
      if (!same) { m._pl = sm.payload; await decodePayload(m); }
      if (isNew) {
        if (live) m._fresh = true;
        const peer = peerOf(m);
        if (!S.msgs.has(peer)) S.msgs.set(peer, []);
        S.msgs.get(peer).push(m);
        added.push(m);
      }
    }));
    sortAll();
    added.reacted = reacted;
    return added;
  }
  /** The code was just typed: decrypt everything that was waiting. */
  async function decryptAll() {
    for (const m of S.byId.values()) if (m._locked) { await decodePayload(m); m.rx = await decReacts(m, m._rawReacts); }
    await setUsers(S.rawUsers);
  }

  // ================= Login + unlock =================
  // - The login lasts until midnight (IST). The session token is kept on this device, sealed with a non-extractable key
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
  }
  async function login(username, password) {
    const r = await api.call('login', { username, password: await C.pwHash(username, password), ua: navigator.userAgent.slice(0, 100) });
    return afterAuth(r);
  }
  async function signup({ username, password, name }) {
    const cfg = await api.call('config');
    if (cfg.full) throw new api.ApiError('full', 'Cloud sync is invite-only right now. Keep playing as guest!');
    const r = await api.call('signup', { username, password: await C.pwHash(username, password), ua: navigator.userAgent.slice(0, 100) });
    S.pendingName = name || null;                 // saved (encrypted) right after the first unlock
    return afterAuth(r);
  }
  const codeLen = () => Number(LS.get('mychat.cl', 0)) || 0;     // just the LENGTH of the code, to know when to try (stays on this device)

  async function keyReady(key, code) {
    S.key = key; S.verifier = await C.makeVerifier(code);
    LS.set('mychat.cl', String(code).length);
    await decryptAll();
    if (S.pendingName) { const n = S.pendingName; S.pendingName = null; try { await saveProfile({ name: n }); } catch (e) { /* can be set later in Profile */ } }
  }
  /** Very first unlock on a brand-new install: the code typed becomes the shared code (the server keeps only a salt + check value). */
  async function firstKey(code) {
    const ksalt = C.randKsalt(), key = await C.deriveKey(code, ksalt), kc = await C.makeKc(key);
    try { const r = await api.call('keyinit', { ksalt, kc }); S.ksalt = r.ksalt; S.kc = r.kc; S.kver = r.kver; }
    catch (e) {
      if (e.code !== 'key_exists') throw e;
      await fullSync();                           // the other phone was first: take its salt and check value, then verify normally
      return tryUnlock(code);
    }
    await keyReady(key, code);
    return 'ok';
  }
  /** The code typed in the sky box. -> 'ok' | 'wrong'. Argon2id runs in a worker (about half a second on a phone). */
  async function tryUnlock(code) {
    code = String(code);
    if (S.key && S.verifier) return (await C.checkVerifier(S.verifier, code)) ? 'ok' : 'wrong';   // already unlocked in this page session: instant
    if (!S.ksalt || !S.kc) return firstKey(code);
    const key = await C.deriveKey(code, S.ksalt);
    if (!(await C.verifyKc(key, S.kc))) return 'wrong';
    await keyReady(key, code);
    return 'ok';
  }
  const verifyCode = async (code) => (S.key && S.verifier ? C.checkVerifier(S.verifier, code) : (await tryUnlock(code)) === 'ok');

  /** Start of every page load: is there a login for today on this device? -> 'ok' | 'expired' | 'none' */
  async function restore() {
    if (api.token && S.uid) return 'ok';                 // "Try again" after a network error
    const rec = await C.loadSession();
    if (!rec || !rec.token) return 'none';
    if (!rec.exp || rec.exp <= Date.now() + 1000) { await C.clearSession(); return 'expired'; }
    api.token = rec.token; S.uid = rec.uid; S.exp = rec.exp;
    S.me = { uid: rec.uid, username: rec.username, name: rec.username, about: '', photo: '' };
    S.key = null; S.verifier = null;
    return 'ok';
  }

  const flash = (msg) => { try { if (msg) sessionStorage.setItem('mychat.flash', msg); } catch (e) { /* ignore */ } };
  let locking = false;
  /** Lock: forget the key and everything decrypted (a reload empties the memory). The day login stays, so the app comes back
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
  const relock = (msg) => lock(msg);

  /** Full logout: push off, server session deleted, key + all local data wiped. */
  async function logout() {
    S.running = false; clearTimeout(dayTimer);
    try { await dropPush(); } catch (e) { /* ignore */ }
    try { await api.call('logout', { fcmToken: (MC.ring && MC.ring.token()) || '' }, { timeout: 6000 }); } catch (e) { /* ignore */ }
    api.disconnect(); api.token = null; S.key = null; S.verifier = null;
    await C.wipeLocal();
    location.reload();
  }
  /** Change the LOGIN password (the unlock code is separate and unchanged). */
  async function changePassword(oldPw, newPw) {
    const username = S.me.username;
    if (newPw.length < 6) throw new api.ApiError('weak_password', 'The new password needs at least 6 characters');
    if (newPw === oldPw) throw new api.ApiError('same_password', 'The new password must differ from the old one');
    await api.call('chpw', { oldPassword: await C.pwHash(username, oldPw), newPassword: await C.pwHash(username, newPw) }, { timeout: 30000 });
  }

  /**
   * Change the unlock code = change the key, so EVERYTHING is re-encrypted: messages, reactions, profile fields, files.
   * Order: read it all (dump) -> decrypt with the old key -> encrypt with the new key -> park re-encrypted files -> one atomic
   * commit on the server (refused as "stale" if anything changed meanwhile; then we simply start over).
   * The other phone is told and asks for the new code. Nothing is lost if this fails half way: the server only swaps at the commit.
   */
  let rekeying = false;                         // our own commit also reaches us as a 'keyinfo' event (it came over HTTP): ignore that one
  async function changeCode(oldCode, newCode, onStep) {
    const step = onStep || (() => {});
    rekeying = true;
    try { return await changeCodeInner(oldCode, newCode, step); } finally { setTimeout(() => { rekeying = false; }, 1500); }
  }
  async function changeCodeInner(oldCode, newCode, step) {
    if (!(await verifyCode(oldCode))) throw new api.ApiError('bad_code', 'The current code is not right');
    if (String(newCode).length < 8 || String(newCode).length > 64) throw new api.ApiError('weak_code', 'Use 8 to 64 characters');
    for (let attempt = 0; attempt < 4; attempt++) {
      step('Reading everything…');
      const d = await api.call('dump', {}, { timeout: 60000 });
      step('Making the new key…');
      const ksalt = C.randKsalt(), key2 = await C.deriveKey(newCode, ksalt), kc = await C.makeKc(key2);
      const re = async (b64, aad) => (b64 ? C.encStr(key2, await C.decStr(S.key, b64, aad), aad) : '');
      const reSafe = async (b64, aad) => { try { return await re(b64, aad); } catch (e) { return ''; } };
      step('Re-encrypting messages…');
      const msgs = [];
      for (const m of d.msgs) {
        const reacts = {};
        for (const uid of Object.keys(m.reacts || {})) { const x = await reSafe(m.reacts[uid], m.id + ':rx:' + uid); if (x) reacts[uid] = x; }
        let payload;
        try { payload = await re(m.payload, m.id); } catch (e) { payload = m.payload; }    // already unreadable: keep as is
        msgs.push({ id: m.id, payload, reacts });
      }
      const users = [];
      for (const u of d.users) users.push({ uid: u.uid, nameEnc: await reSafe(u.nameEnc, u.uid + ':name'), aboutEnc: await reSafe(u.aboutEnc, u.uid + ':about'), photoEnc: '' });
      let n = 0;
      for (const fl of d.files) {
        step(`Re-encrypting files (${++n}/${d.files.length})…`);
        const r = await api.call('file', { fileId: fl.fileId }, { timeout: 90000 });
        const bytes = await C.decBytes(S.key, C.b64d(r.data));
        await api.call('rekeyfile', { fileId: fl.fileId, data: C.b64e(await C.encBytes(key2, bytes)) }, { timeout: 120000 });
      }
      step('Saving…');
      try {
        const r = await api.call('rekey', { baseVer: d.kver, ksalt, kc, msgs, users, files: d.files.map((x) => x.fileId) }, { timeout: 120000 });
        S.key = key2; S.verifier = await C.makeVerifier(newCode); S.ksalt = r.ksalt; S.kc = r.kc; S.kver = r.kver;
        LS.set('mychat.cl', String(newCode).length);
        step('Refreshing…');
        await fullSync(); refreshUI();
        return true;
      } catch (e) {
        if (e.code !== 'stale') throw e;           // a message arrived meanwhile: read everything again
      }
    }
    throw new api.ApiError('stale', 'Messages kept arriving while re-encrypting. Please try again.');
  }

  // ---- Leaving the app: the private area hides itself (stealth.js); here only the blur for the app switcher, and the day check ----
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('privacy', document.hidden);
    if (!document.hidden && S.exp && Date.now() >= S.exp) forceLogout('A new day has started. Please log in again.');
  });

  // ================= 1-hour clearing (this device only) + 3-day permanent delete =================
  // A message that has been SEEN is removed from this phone 1 hour later: mine count from when the other person saw it (blue
  // tick, server sAt), theirs from when I saw it. Unseen messages never clear. "Removed" means gone from the screen and from
  // memory (decrypted text, thumbnails, picture URLs, audio); the server keeps everything, and typing the unlock code again
  // brings it all back with a fresh hour.
  // On top of that every message is gone for good 3 days after it was sent (the server deletes it, seen or not; see cleanup() in
  // server.js). Here the same limit is applied on the phone, so nothing older than 3 days can stay on screen or in memory.
  const CLEAR_MS = 60 * 60 * 1000;
  const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
  const expiryOf = (m) => {
    if (m.pending || m.failed || m.uploading) return 0;
    const hard = m.ts ? m.ts + MAX_AGE_MS : 0;
    let soft = 0;
    if (m.status === 2) { const base = Math.max(m.sAt || 0, m._shown || 0); soft = base ? base + CLEAR_MS : 0; }
    return soft && hard ? Math.min(soft, hard) : (soft || hard);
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
  async function purgeExpired(before) {             // before = (optional) server says: everything sent before this time is deleted now
    if (!S.running || purging || document.querySelector('.lightbox')) return;
    const now = Date.now(), gone = [];
    for (const m of S.byId.values()) {
      const e = expiryOf(m);
      if ((e && now >= e) || (typeof before === 'number' && m.ts && m.ts < before && !m.pending && !m.failed && !m.uploading)) gone.push(m);
    }
    if (!gone.length) return;
    purging = true;
    try {
      if (MC.ui && MC.ui.ready && MC.ui.vanish) await MC.ui.vanish(gone.map((m) => m.id));
      for (const m of gone) { const peer = peerOf(m); S.more[peer] = false; S.hidden[peer] = true; dropMsg(m); }
      S.dirty = true;
      refreshUI();
    } finally { purging = false; }
  }
  /** The unlock code was just typed (or re-typed): bring back what was cleared, and start a fresh hour for everything shown. */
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

  // ================= Sync & realtime (Socket.io) =================
  // Ab polling nahi: server naya message / tick / typing / online turant PUSH karta hai.
  async function fullSync() {
    const r = await api.call('sync', {}, { timeout: 40000 });
    S.pv = r.pv; S.peers = r.peers || {}; S.vapid = r.vapid || S.vapid;
    S.ksalt = r.ksalt || S.ksalt; S.kc = r.kc || S.kc; S.kver = r.kver || S.kver;
    await setUsers(r.users);
    S.msgs.clear(); S.byId.clear(); S.cleared.clear(); S.dirty = false; S.hidden = {};
    await mergeMsgs(r.msgs);
    S.since = r.maxUpd || 0;
    for (const p of S.users.keys()) if (p !== S.uid) S.more[p] = (S.msgs.get(p) || []).length >= 1;
  }

  const bumpSince = (msgs) => { for (const m of msgs) if (m.upd > S.since) S.since = m.upd; };
  const typingTimers = {};
  let seenBusy = false;

  /** Is chat me jo messages mere liye aaye hain aur "seen" nahi => server ko batao (blue ticks). */
  function autoSeen() {
    if (!S.running || !S.current || !isActive() || seenBusy) return;
    const peer = S.current;
    if (!(S.msgs.get(peer) || []).some((m) => m.to === S.uid && m.status < 2 && !m.deleted)) return;
    seenBusy = true;
    api.call('seen', { peer }, { timeout: 15000 })
      .then((r) => mergeMsgs(r.msgs || []).then(() => { bumpSince(r.msgs || []); refreshUI(); }))
      .catch(() => {})
      .finally(() => { seenBusy = false; });
  }

  /** Reconnect ke baad: jo miss hua wo lao. */
  async function catchUp() {
    if (!S.running) return;
    try {
      const r = await api.call('poll', { since: S.since }, { timeout: 25000 });
      if (r.peers) S.peers = mergePeers(r.peers);
      if (r.pv && r.pv !== S.pv) { S.pv = r.pv; refreshUsers(); }
      if (r.msgs && r.msgs.length) {
        const added = await mergeMsgs(r.msgs, true);
        bumpSince(r.msgs);
        notifyIncoming(added);
      }
      refreshUI(); autoSeen();
    } catch (e) { if (e.code === 'auth') forceLogout('Your session has ended. Please log in again.'); }
  }

  function mergePeers(inc) {
    const out = Object.assign({}, S.peers);
    for (const k of Object.keys(inc)) out[k] = Object.assign({}, out[k], inc[k], { typingTo: out[k] && out[k].typingTo });
    return out;
  }
  // Presence = actually looking at the private area. In the decoy sky you appear offline.
  const isVisible = () => !document.hidden && !!(MC.stealth && MC.stealth.isChat());
  function sendVis() { if (S.running) api.call('vis', { vis: isVisible() }, { timeout: 8000 }).catch(() => {}); }

  let bound = false;
  function bindRealtime() {
    if (bound) return; bound = true;
    api.on('upd', async (d) => {
      if (!S.running || !d || !d.msgs) return;
      const added = await mergeMsgs(d.msgs, true);
      bumpSince(d.msgs);
      for (const m of added) if (m.from !== S.uid && S.peers[m.from]) { S.peers[m.from].typingTo = ''; clearTimeout(typingTimers[m.from]); }
      notifyIncoming(added);
      refreshUI(); autoSeen();
      if (MC.ui && MC.ui.ready) added.reacted.forEach((x) => MC.ui.reactFx(x.m, x.emoji));
    });
    // the other phone changed the unlock code: our key is no longer valid, so lock and ask for the new code
    api.on('keyinfo', (d) => {
      if (!d || rekeying) return;
      if (S.key && d.kver !== S.kver) return relock('The unlock code was changed on the other phone. Type the new code.');
      S.ksalt = d.ksalt; S.kc = d.kc; S.kver = d.kver;
    });
    api.on('peers', (d) => { if (!S.running) return; S.peers = mergePeers(d); if (MC.ui) { MC.ui.updateStatus(); MC.ui.presenceChanged(); } });
    api.on('typing', (d) => {
      if (!S.running || !d || !d.from) return;
      S.peers[d.from] = Object.assign({}, S.peers[d.from], { typingTo: S.uid });
      clearTimeout(typingTimers[d.from]);
      typingTimers[d.from] = setTimeout(() => { if (S.peers[d.from]) S.peers[d.from].typingTo = ''; if (MC.ui) { MC.ui.updateStatus(); MC.ui.presenceChanged(); } }, 4500);
      if (MC.ui) { MC.ui.updateStatus(); MC.ui.presenceChanged(); }
    });
    api.on('purge', (d) => { if (d && typeof d.before === 'number') purgeExpired(d.before); });   // server just deleted everything older than 3 days
    api.on('pv', (d) => { if (S.running && d && d.pv !== S.pv) { S.pv = d.pv; refreshUsers(); } });
    api.on('state', (ok) => { if (MC.ui && MC.ui.setConn) MC.ui.setConn(ok); });
    api.on('reconnected', () => { catchUp(); });
    api.on('autherr', () => forceLogout('Your session has ended. Please log in again.'));
    api.on('revoked', () => forceLogout('Your password was changed. Log in with the new one.'));   // dusre device se password change hua
  }
  function pollNow() { autoSeen(); if (S.running && !api.connected && api.socket) api.socket.connect(); }
  async function refreshUsers() {
    try {
      const r = await api.call('users');
      await setUsers(r.users); S.pv = r.pv;
      if (MC.ui) { MC.ui.profileChanged(); refreshUI(); }
    } catch (e) { /* next time */ }
  }

  // ================= Notifications =================
  async function askNotif() {
    if (!('Notification' in window)) return 'unsupported';
    let r = Notification.permission;
    if (r !== 'granted') { try { r = await Notification.requestPermission(); } catch (e) { r = 'denied'; } }
    if (r === 'granted') setupPush();
    return r;
  }

  // ---- Web Push (VAPID): app band ho tab bhi notification ----
  const b64u8 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  async function setupPush() {
    try {
      if (!S.vapid || !S.settings.notif || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      const want = b64u8(S.vapid);
      const have = sub && sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
      if (sub && have && (have.length !== want.length || have.some((v, i) => v !== want[i]))) { await sub.unsubscribe(); sub = null; }  // server key badli
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
      await api.call('pushsub', { sub: sub.toJSON() });
      S.pushOn = true;
    } catch (e) { S.pushOn = false; }
  }
  async function dropPush() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await api.call('pushunsub', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
      S.pushOn = false;
    } catch (e) { /* ignore */ }
  }
  function notifyIncoming(added) {
    const inc = added.filter((m) => m.to === S.uid && !m.deleted);
    if (!inc.length) return;
    const last = inc[inc.length - 1];
    const active = isActive() && S.current === last.from;
    const chatOpen = !!(MC.stealth && MC.stealth.isChat());
    if (S.settings.sound && chatOpen) u.sfx('in');
    if (chatOpen && S.current === last.from && MC.fx) MC.fx.wordFx(last.t);
    if (!active && S.settings.notif && !(S.pushOn && document.hidden) && 'Notification' in window && Notification.permission === 'granted') {
      // Stealth: always the same text. No sender, no message text, no "chat".
      const title = 'BrainSkillz';
      const opts = { body: '🧩 New level unlocked!', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'star', renotify: true };
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(() => {});
      } else {
        try { const n = new Notification(title, opts); n.onclick = () => { window.focus(); n.close(); }; } catch (e) { /* ignore */ }
      }
    }
  }
  // A tapped alert only brings the app forward (decoy sky). It never opens the private area by itself.
  try { if (new URLSearchParams(location.search).has('peer')) history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }

  // ================= Sending =================
  let queue = Promise.resolve();
  function enqueue(m) {
    m.pending = true; m.failed = false;
    queue = queue.then(() => m._send()).catch(() => {});
  }
  function attachReply(m) {
    if (S.replyTo) {
      const r = S.replyTo;
      m.rp = { id: r.id, s: preview(r).slice(0, 120), u: r.from };
      m.reply = r.id;
      MC.core.clearReply();
    } else { m.rp = null; m.reply = ''; }
  }
  function newLocal(type, peer, extra) {
    return Object.assign({
      id: u.mid(), ts: nextTs(peer), from: S.uid, to: peer, type, status: -1, pending: true, failed: false,
      t: '', rp: null, f: null, edited: 0, deleted: 0, starred: 0, upd: 0, reply: '', fileId: '', dec: true, _pl: '__local',
    }, extra || {});
  }
  function addLocal(m) {
    S.byId.set(m.id, m);
    if (!S.msgs.has(m.to)) S.msgs.set(m.to, []);
    S.msgs.get(m.to).push(m);
    if (S.settings.sound) u.sfx('out');
    m._fresh = true;
    MC.ui.localAdded(m);
    refreshUI();
  }
  async function transmit(m) {
    const payload = await C.encStr(S.key, JSON.stringify({ t: m.t, rp: m.rp || undefined, f: m.f || undefined }), m.id);
    const r = await api.call('send', { id: m.id, to: m.to, type: m.type, payload, replyId: m.reply || '', fileId: m.fileId || '' }, { timeout: 40000 });
    Object.assign(m, r.msg, { pending: false, failed: false, uploading: false });
    m._pl = r.msg.payload; m.dec = true;
    S.since = Math.max(S.since, r.msg.upd || 0);
    sortAll();
    MC.ui.msgChanged(m);
    refreshUI();
  }
  function failed(m, e) {
    m.failed = true; m.pending = false; m.uploading = false;
    if (e && e.code === 'auth') return forceLogout('Your session has ended. Please log in again.');
    MC.ui.msgChanged(m);
    if (e && e.code && e.code !== 'network') u.toast(e.message);
  }

  function sendText(text) {
    text = (text || '').trim();
    if (!text || !S.current) return false;
    if (S.editing) { editMsg(S.editing, text); return true; }
    if (text.length > 4000) { u.toast('That is too long (max 4000 characters)'); return false; }
    const m = newLocal('text', S.current, { t: text });
    attachReply(m);
    m._send = async () => { try { await transmit(m); } catch (e) { failed(m, e); } };
    addLocal(m); enqueue(m);
    if (MC.fx) MC.fx.wordFx(text);
    return true;
  }

  // ----- image / file helpers -----
  async function gz(bytes, mode) {
    const s = mode === 'z' ? new CompressionStream('gzip') : new DecompressionStream('gzip');
    const w = s.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(s.readable).arrayBuffer());
  }
  async function loadBitmap(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* fall through */ } }
    return new Promise((res, rej) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  const toBlob = (cv, type, q) => new Promise((res) => cv.toBlob(res, type, q));
  async function prepImage(file) {
    const bmp = await loadBitmap(file);
    let w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    const MAX = 1280, sc = Math.min(1, MAX / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); ctx.drawImage(bmp, 0, 0, cw, ch);
    const blob = await toBlob(cv, 'image/jpeg', 0.72);
    const tc = document.createElement('canvas'); const ts = 20 / Math.max(cw, ch);
    tc.width = Math.max(1, Math.round(cw * ts)); tc.height = Math.max(1, Math.round(ch * ts));
    tc.getContext('2d').drawImage(cv, 0, 0, tc.width, tc.height);
    return { blob, w: cw, h: ch, th: tc.toDataURL('image/jpeg', 0.5) };
  }

  function queueFile(file, caption, extra) {
    const peer = S.current;
    const isImg = /^image\/(jpeg|png|webp|gif|bmp)/.test(file.type) && !(extra && extra.v);
    const m = newLocal(isImg ? 'image' : 'file', peer, {
      t: caption || '', uploading: true,
      f: Object.assign({ n: file.name || 'file', s: file.size, m: file.type || 'application/octet-stream' }, extra || {}),
    });
    attachReply(m);
    m._blob = URL.createObjectURL(file);        // sender ko turant preview
    m._send = async () => {
      try {
        m.uploading = true; m.pending = true; MC.ui.msgChanged(m);
        if (!m.fileId) {
          let bytes;
          if (isImg) {
            const p = await prepImage(file);
            bytes = new Uint8Array(await p.blob.arrayBuffer());
            Object.assign(m.f, { m: 'image/jpeg', w: p.w, h: p.h, th: p.th, s: bytes.length });
            const old = m._blob; m._blob = URL.createObjectURL(p.blob); URL.revokeObjectURL(old);
          } else {
            bytes = new Uint8Array(await file.arrayBuffer());
            if (!m.f.v && typeof CompressionStream !== 'undefined') {
              try { const z = await gz(bytes, 'z'); if (z.length < bytes.length * 0.95) { bytes = z; m.f.z = 1; } } catch (e) { /* send raw */ }
            }
          }
          if (bytes.length > MAX_FILE) { const e = new api.ApiError('too_big', 'That file is larger than 6 MB'); throw e; }
          const ct = await C.encBytes(S.key, bytes);
          const up = await api.call('upload', { data: C.b64e(ct) }, { timeout: 120000 });
          m.fileId = up.fileId;
        }
        await transmit(m);
      } catch (e) { failed(m, e); }
    };
    addLocal(m); enqueue(m);
  }
  function sendFiles(files, caption) {
    if (!S.current) return;
    files = Array.from(files);
    files.forEach((f, i) => {
      if (f.size > 25 * 1024 * 1024) { u.toast(`"${f.name}" is too large (max 6 MB)`); return; }
      queueFile(f, i === 0 ? caption : '');
    });
  }

  // ----- voice notes -----
  const rec = { mr: null, chunks: [], t0: 0, stream: null, mime: '' };
  async function recStart() {
    if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('Voice notes are not supported in this browser');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.chunks = []; rec.stream = stream; rec.mr = mr; rec.t0 = Date.now(); rec.mime = mr.mimeType || mime || 'audio/webm';
    mr.ondataavailable = (e) => { if (e.data && e.data.size) rec.chunks.push(e.data); };
    mr.start();
  }
  function recStop(send) {
    return new Promise((resolve) => {
      const mr = rec.mr;
      if (!mr) return resolve();
      mr.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        const dur = (Date.now() - rec.t0) / 1000;
        const type = rec.mime.split(';')[0];
        const blob = new Blob(rec.chunks, { type });
        rec.mr = null;
        if (send && dur > 0.7 && S.current) {
          const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
          queueFile(new File([blob], 'Voice message.' + ext, { type }), '', { v: 1, d: Math.round(dur) });
        }
        resolve();
      };
      try { mr.stop(); } catch (e) { resolve(); }
    });
  }

  // ================= Edit / Delete / Star =================
  async function editMsg(m, text) {
    try {
      const payload = await C.encStr(S.key, JSON.stringify({ t: text, rp: m.rp || undefined, f: m.f || undefined }), m.id);
      const r = await api.call('edit', { id: m.id, payload });
      await mergeMsgs([r.msg]); S.since = Math.max(S.since, r.msg.upd);
      MC.core.clearEdit(); refreshUI();
    } catch (e) { u.toast(e.message || 'Could not edit'); }
  }
  async function deleteMsg(m) {
    try {
      const r = await api.call('del', { id: m.id });
      await mergeMsgs([r.msg]); S.since = Math.max(S.since, r.msg.upd);
      refreshUI();
    } catch (e) { u.toast(e.message || 'Could not delete'); }
  }
  async function starMsg(m, on) {
    m.starred = on ? 1 : 0; MC.ui.msgChanged(m);
    try { const r = await api.call('star', { id: m.id, on: on ? 1 : 0 }); S.since = Math.max(S.since, r.msg.upd); }
    catch (e) { m.starred = on ? 0 : 1; MC.ui.msgChanged(m); u.toast('Could not star this'); }
  }
  /** Toggle my emoji reaction on a message (same emoji again = remove). Optimistic, rolled back on failure. */
  async function react(m, emoji) {
    const prev = m.rx ? m.rx[S.uid] : undefined;
    const next = prev === emoji ? '' : emoji;
    m.rx = Object.assign({}, m.rx);
    if (next) m.rx[S.uid] = next; else delete m.rx[S.uid];
    MC.ui.msgChanged(m);
    try {
      const enc = next ? await C.encStr(S.key, next, m.id + ':rx:' + S.uid) : '';
      const r = await api.call('react', { id: m.id, enc });
      S.since = Math.max(S.since, r.msg.upd || 0);
      m.upd = r.msg.upd;
    } catch (e) {
      m.rx = Object.assign({}, m.rx);
      if (prev) m.rx[S.uid] = prev; else delete m.rx[S.uid];
      MC.ui.msgChanged(m); u.toast('Could not send that reaction');
    }
    return next;
  }
  async function loadOlder(peer) {
    const arr = (S.msgs.get(peer) || []).filter((m) => !m.pending && !m.failed);
    const before = arr.length ? arr[0].ts : Date.now() + 1;
    const r = await api.call('history', { peer, before, limit: 50 });
    S.more[peer] = !!r.more;
    if (r.msgs.length) await mergeMsgs(r.msgs);
    return r.msgs.length;
  }

  // ================= Profile =================
  async function saveProfile(p) {
    const body = {};
    if (p.name !== undefined) body.nameEnc = await C.encStr(S.key, p.name, S.uid + ':name');
    if (p.about !== undefined) body.aboutEnc = await C.encStr(S.key, p.about, S.uid + ':about');
    if (p.photo !== undefined) body.photoEnc = p.photo ? await C.encStr(S.key, p.photo, S.uid + ':photo') : '';
    const r = await api.call('profile', body);
    S.pv = r.pv;
    const mine = S.me || { uid: S.uid, username: '' };
    if (p.name !== undefined) mine.name = p.name || mine.username;
    if (p.about !== undefined) mine.about = p.about;
    if (p.photo !== undefined) mine.photo = p.photo;
    S.me = mine; S.users.set(S.uid, mine);
    if (MC.ui && MC.ui.ready) { MC.ui.profileChanged(); refreshUI(); }
  }

  // ================= Files (download / view) =================
  const fileCache = new Map();
  function getFileUrl(m) {
    if (m._blob) return Promise.resolve(m._blob);
    if (!m.fileId || !m.f) return Promise.reject(new Error('no file'));
    if (fileCache.has(m.fileId)) return fileCache.get(m.fileId);
    const p = (async () => {
      const r = await api.call('file', { fileId: m.fileId }, { timeout: 90000 });
      let bytes = await C.decBytes(S.key, C.b64d(r.data));
      if (m.f.z) bytes = await gz(bytes, 'u');
      return URL.createObjectURL(new Blob([bytes], { type: m.f.m || 'application/octet-stream' }));
    })();
    fileCache.set(m.fileId, p);
    p.catch(() => fileCache.delete(m.fileId));
    return p;
  }
  async function downloadFile(m) {
    try {
      const url = await getFileUrl(m);
      const a = document.createElement('a');
      a.href = url; a.download = (m.f && m.f.n) || 'file'; document.body.append(a); a.click(); a.remove();
    } catch (e) { u.toast('Could not download the file'); }
  }

  // ================= Misc UI-state helpers =================
  function clearReply() { S.replyTo = null; if (MC.ui && MC.ui.ready) MC.ui.renderReplyBar(); }
  function clearEdit() { S.editing = null; if (MC.ui && MC.ui.ready) MC.ui.renderReplyBar(); }
  function markTyping() {
    const now = Date.now();
    if (!S.current || now - S.typingAt < 2200) return;
    S.typingAt = now;
    api.call('typing', { to: S.current }, { timeout: 8000 }).catch(() => {});
  }
  async function startApp() {
    bindRealtime();
    await api.connect();            // WebSocket (token galat ho to ApiError 'auth')
    await fullSync();
    S.running = true;
    dayEndTimer();
    if (!purgeT) purgeT = setInterval(purgeExpired, 10000);
    MC.stealth.begin();               // the decoy sky comes first; the private area opens only with the secret code
    try { history.replaceState(history.state, '', location.pathname + location.search + '#u'); } catch (e) { /* ignore */ }   // SW ko pata chale: app unlocked
    MC.ui.setConn(true);
    updateTitle();
    catchUp();                      // sync ke dauran aaye events na chhute
    setupPush();
  }
  function retry(m) { if (m.failed && m._send) { enqueue(m); MC.ui.msgChanged(m); } }

  document.addEventListener('visibilitychange', () => { sendVis(); if (!document.hidden) pollNow(); });
  window.addEventListener('focus', () => { sendVis(); pollNow(); });
  window.addEventListener('online', () => { if (S.running && api.socket && !api.connected) api.socket.connect(); });
  window.addEventListener('pointerdown', u.unlockAudio, { once: true });
  window.addEventListener('keydown', u.unlockAudio, { once: true });

  MC.core = {
    applyTheme, setTheme, saveSettings, resolvedTheme, THEMES, sendVis, react, isVisible, codeLen, tryUnlock, verifyCode, changeCode, keyReady: () => !!S.key,
    login, signup, restore, logout, forceLogout, lockNow, changePassword, startApp, afterAuth, freshStart, purgeExpired,
    sendText, sendFiles, recStart, recStop, retry, editMsg, deleteMsg, starMsg, loadOlder, saveProfile,
    getFileUrl, downloadFile, preview, unreadCount, totalUnread, lastMsg, canEdit, nameOf, peerOf, lock,
    clearReply, clearEdit, markTyping, pollNow, askNotif, setupPush, dropPush, refreshUI, isActive, updateTitle, mergeMsgs,
  };
})();
