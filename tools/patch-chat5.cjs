/* One-off patch used while building v5 (chat.js + index.html). Safe to delete. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'docs');
function patch(file, fn) {
  const f = path.join(root, file); let s = fs.readFileSync(f, 'utf8');
  const r = (a, b) => { if (!s.includes(a)) throw new Error(file + ' not found: ' + a.slice(0, 80)); s = s.replace(a, () => b); };
  fn(r, () => s, (v) => { s = v; }); fs.writeFileSync(f, s);
}

patch('js/chat.js', (r) => {
  r("  ui.start = function () {", "  ui.start = function (opts) {");
  r("    MC.showScreen('app');\n    ui.ready = true;", "    if (opts && opts.keepDecoy) { const a = document.getElementById('app'); if (a) a.classList.remove('hidden'); }   // opening: the sky stays on top while it dissolves\n    else MC.showScreen('app');\n    ui.ready = true;");

  // rail icons live in a .ri span now (the button also holds a label)
  r("    set(el.railLogoIc, 'orbit'); set(el.railChat, 'emoji'); set(el.railSky, 'moonStar'); set(el.railStar, 'star'); set(el.railSettings, 'settings');",
    "    const rail = (node, name) => { const i = node && node.querySelector('.ri'); if (i) i.innerHTML = u.ic(name); };\n    set(el.railLogoIc, 'orbit'); rail(el.railChat, 'emoji'); rail(el.railSky, 'moonStar'); rail(el.railStar, 'star'); rail(el.railSettings, 'settings');");
  r("    if (el.railTheme) el.railTheme.innerHTML = ic;", "    if (el.railTheme) { const i = el.railTheme.querySelector('.ri'); if (i) i.innerHTML = ic; }");

  // 30-minute clearing: remember when a message was first on screen, show the "safe on the server" pill, vanish animation
  r("  ui.sleep = function () {", `  let safeNode = null;
  function safeEl() {
    if (!safeNode) safeNode = h('div', { class: 'safe-pill' }, h('span', { html: u.ic('lock') }), 'Earlier messages are safe on the server');
    return safeNode;
  }
  /** Rows of messages that are about to be cleared from this phone fade away first. */
  ui.vanish = function (ids) {
    return new Promise((res) => {
      let any = false;
      if (ui.ready) ids.forEach((id) => { const n = nodes.get(id); if (n) { n.row.classList.add('vanish'); any = true; } });
      setTimeout(res, any ? 440 : 0);
    });
  };
  ui.forget = function (id) { nodes.delete(id); };

  ui.sleep = function () {`);
  r("    if (S.more[S.current] && arr.length) desired.push(olderEl());\n    let prev = null;\n    for (const m of arr) {",
    "    if (S.hidden && S.hidden[S.current]) desired.push(safeEl());\n    if (S.more[S.current] && arr.length) desired.push(olderEl());\n    let prev = null;\n    const stamp = core.isActive() && MC.stealth.isChat() ? Date.now() : 0;      // first time on screen: the 30 minutes start\n    for (const m of arr) {\n      if (stamp && !m._shown) m._shown = stamp;");

  // jump to latest: glides in (class toggle, not display:none) and glides down
  r("    el.scrollDown.classList.toggle('hidden', !far);", "    el.scrollDown.classList.toggle('on', far);");
  r("    el.scrollDown.addEventListener('click', () => { scrollBottom(true); });", `    el.scrollDown.addEventListener('click', glideBottom);
    ['touchstart', 'wheel', 'pointerdown'].forEach((ev) => el.msgsWrap.addEventListener(ev, () => cancelAnimationFrame(glideRaf), { passive: true }));`);
  r("  const scrollBottom = (smooth) =>", `  let glideRaf = 0;
  function glideBottom() {
    cancelAnimationFrame(glideRaf);
    const w = el.msgsWrap, from = w.scrollTop, dist = w.scrollHeight - w.clientHeight - from;
    if (dist <= 0) return;
    u.haptic(6);
    const t0 = performance.now(), dur = Math.min(720, Math.max(260, dist * 0.45));
    const step = (n) => { const k = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - k, 3); w.scrollTop = from + dist * e; if (k < 1) glideRaf = requestAnimationFrame(step); else markSeenLocal(); };
    glideRaf = requestAnimationFrame(step);
  }
  const scrollBottom = (smooth) =>`);

  // person card: an elegant empty state
  r("    const shared = h('div', { class: 'shared' });\n    for (let i = 0; i < 6; i++) {\n      const m = imgs[i], t = h('i', { class: m ? 'has' : '', onclick: m ? () => lightbox(m) : null });\n      if (m) core.getFileUrl(m).then((url) => { t.style.backgroundImage = 'url(\"' + url + '\")'; }).catch(() => {});\n      shared.append(t);\n    }",
    `    const shared = h('div', { class: imgs.length ? 'shared' : 'shared-empty' });
    if (!imgs.length) {
      shared.append(h('span', { class: 'se-art', html: EMPTY_ART }), h('b', {}, 'No shared photos yet'), h('span', {}, 'Photos you share will appear here.'));
    } else {
      for (let i = 0; i < 6; i++) {
        const m = imgs[i], t = h('i', { class: m ? 'has' : '', onclick: m ? () => lightbox(m) : null });
        if (m) core.getFileUrl(m).then((url) => { t.style.backgroundImage = 'url("' + url + '")'; }).catch(() => {});
        shared.append(t);
      }
    }`);
  r("  ui.renderPerson = function () {", `  const EMPTY_ART = '<svg viewBox="0 0 132 96" aria-hidden="true"><defs><linearGradient id="spg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#CE8E98"/><stop offset="1" stop-color="#B8893B"/></linearGradient></defs>'
    + '<g transform="rotate(-9 44 52)"><rect x="12" y="24" width="64" height="50" rx="12" fill="url(#spg)" opacity=".28"/></g>'
    + '<g transform="rotate(7 86 50)"><rect x="52" y="20" width="68" height="54" rx="12" fill="var(--glass-solid)" stroke="url(#spg)" stroke-width="2"/><circle cx="74" cy="40" r="6.5" fill="url(#spg)"/><path d="M56 70l18-18 12 12 8-8 18 14z" fill="url(#spg)" opacity=".55"/></g>'
    + '<path d="M22 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="url(#spg)"/></svg>';
  ui.renderPerson = function () {`);

  // settings texts
  r("'The app locks when it is closed or away for over a minute. Log in again, then type your unlock code in the sky. The code is never stored on this device.'",
    "'You log in once a day: the login lasts until midnight. The chat hides itself whenever you leave the app, and the unlock code is asked again every time. It is never stored on this device.'");
  r("      btn('lock', 'Lock now', 'Alerts keep working', () => core.lockNow()),",
    "      h('div', { class: 'muted small pad' }, 'Messages that have been seen disappear from this phone 30 minutes later. They stay safe on the server and come back when you type the unlock code.'),\n      btn('lock', 'Lock now', 'Forgets the unlock code. Alerts keep working', () => core.lockNow()),");
});

patch('index.html', (r) => {
  r('<button id="rail-chat" class="rail-btn on" aria-label="Conversation" title="Conversation"></button>', '<button id="rail-chat" class="rail-btn on" aria-label="Conversation" data-tip="Conversation"><span class="ri"></span><span class="rl">Chat</span></button>');
  r('<button id="rail-sky" class="rail-btn" aria-label="Back to the sky" title="Back to the sky"></button>', '<button id="rail-sky" class="rail-btn" aria-label="Back to the sky" data-tip="Back to the sky"><span class="ri"></span><span class="rl">Sky</span></button>');
  r('<button id="rail-theme" class="rail-btn" aria-label="Appearance" title="Appearance"></button>', '<button id="rail-theme" class="rail-btn" aria-label="Appearance" data-tip="Appearance"><span class="ri"></span><span class="rl">Theme</span></button>');
  r('<button id="rail-star" class="rail-btn" aria-label="Starred messages" title="Starred messages"></button>', '<button id="rail-star" class="rail-btn" aria-label="Starred messages" data-tip="Starred messages"><span class="ri"></span><span class="rl">Starred</span></button>');
  r('<button id="rail-settings" class="rail-btn" aria-label="Settings" title="Settings"></button>', '<button id="rail-settings" class="rail-btn" aria-label="Settings" data-tip="Settings"><span class="ri"></span><span class="rl">Settings</span></button>');
  r('<button id="rail-me" class="rail-me" aria-label="Profile" title="Profile"></button>', '<button id="rail-me" class="rail-me" aria-label="Profile" data-tip="Profile"></button>');
  r('<button id="scroll-down" class="scroll-down hidden" aria-label="Scroll to latest">', '<button id="scroll-down" class="scroll-down" aria-label="Jump to latest">');
  r('<div class="dc-hint">Drag to turn &middot; Pinch to zoom</div>', '<div class="dc-hint">Drag the sky &middot; spin a planet &middot; pinch to zoom</div>');
  r('<meta name="theme-color" content="#FAF7F2">', '<meta name="theme-color" content="#FBF7F2">');
});
console.log('chat.js + index.html patched');
