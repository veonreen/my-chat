/* BrainSkillz service worker: app shell cache (opens offline) + the quiet "new level" alert + the daily-challenge alert. */
const CACHE = 'bs-v1';
try { self.window = self; importScripts('js/config.js'); } catch (e) { /* offline at install: ring replies are skipped until the next start */ }   // gives self.MYCHAT_API   // change this with every release => old cache is deleted and both phones get the new version
const SHELL = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/config.js', 'js/icons.js', 'js/util.js', 'js/crypto.js', 'js/vendor/socket.io.min.js', 'js/api.js', 'js/emoji.js', 'js/fx.js',
  'js/app.js', 'js/chat.js', 'js/ring.js', 'js/stealth.js', 'js/boot.js', 'js/kdf-worker.js', 'js/vendor/argon2.js',
  'css/game.css', 'js/game/engine.js', 'js/game/icons.js', 'js/game/kiko.js', 'js/game/store.js', 'js/game/audio.js', 'js/game/ui.js', 'js/game/play.js', 'js/game/versus.js',
  'js/game/games/common.js', 'js/game/games/tap.js', 'js/game/games/odd.js', 'js/game/games/memory.js', 'js/game/games/shade.js', 'js/game/games/truefalse.js',
  'js/game/games/match.js', 'js/game/games/reflex.js', 'js/game/games/balance.js', 'js/game/games/picture.js', 'js/game/games/maze.js',
  'fonts/fraunces.woff2', 'fonts/inter-tight.woff2', 'fonts/sora.woff2', 'fonts/manrope.woff2',
  'icons/logo.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Same-origin GET: network first (updates arrive at once), cache when offline.
// cache:'no-cache' makes the browser revalidate even GitHub Pages' ~10 minute HTTP cache.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});

// Web Push. Stealth: whatever the server sends, the alert text is ALWAYS the same. No sender, no message text, no "chat".
// While the app is on screen (hash #u = logged in) nothing is shown: nothing glows: an unread count would give the chat away.
// ----- Challenge alert (the wake-up alert) when no tab is open: a notification that stays until you play or tap Later. -----
const RING_TXT = '⏰ Your daily challenge ends soon!';
const ringAck = (ack, state) => (self.MYCHAT_API && /^[a-f0-9]{32}$/.test(ack || '')
  ? fetch(self.MYCHAT_API + '/api', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'ringack', ack, state }) }).catch(() => {})
  : Promise.resolve());
const anyVisible = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => l.some((c) => c.visibilityState === 'visible' && /#u$/.test(c.url)));
async function onRing(d) {
  if (await anyVisible()) return;                             // an open tab shows its own full-screen alert (socket)
  await ringAck(d.a, 'seen');
  return self.registration.showNotification(RING_TXT, {
    body: 'Play now to keep your streak.', tag: 'ring', renotify: true, requireInteraction: true, vibrate: [500, 200, 500, 200, 500, 200, 900],
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    actions: [{ action: 'answer', title: 'Play' }, { action: 'decline', title: 'Later' }],
    data: { t: 'ring', id: d.i, ack: d.a, ts: Date.now() },
  });
}
async function onRingEnd(d) {
  (await self.registration.getNotifications({ tag: 'ring' })).forEach((n) => n.close());
  if (d.m) return self.registration.showNotification('BrainSkillz', { body: '⏰ A daily challenge just ended', tag: 'ring-end', silent: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
  await self.registration.showNotification('BrainSkillz', { body: RING_TXT, tag: 'ring-end', silent: true });     // browsers require a visible alert per push: show it and drop it at once
  await new Promise((r) => setTimeout(r, 400));
  (await self.registration.getNotifications({ tag: 'ring-end' })).forEach((n) => n.close());
}
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  if (d.t === 'ring') return e.waitUntil(onRing(d));
  if (d.t === 'x') return e.waitUntil(onRingEnd(d));
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    if (list.some((c) => c.visibilityState === 'visible' && /#u$/.test(c.url))) return;
    return self.registration.showNotification('BrainSkillz', {
      body: '🧩 New level unlocked!',
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      tag: 'star', renotify: true,
    });
  }));
});
// Tapping the alert only brings the app forward. It never opens the private area: you still type the secret code.
self.addEventListener('notificationclick', (e) => {
  const n = e.notification; n.close();
  const openApp = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  });
  if (n.tag === 'ring') {                                      // Decline stops it; Answer (or a tap on the card) answers and opens the app (code still needed)
    const dd = n.data || {};
    if (e.action === 'decline') return e.waitUntil(ringAck(dd.ack, 'declined'));
    return e.waitUntil(ringAck(dd.ack, 'answered').then(openApp));
  }
  if (n.tag === 'ring-end') return e.waitUntil(openApp());
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  }));
});
