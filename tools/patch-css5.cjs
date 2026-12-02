/* One-off patch used while building v5 (style.css: Ivory Rose palette + new pieces). Safe to delete. */
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'docs', 'css', 'style.css');
let s = fs.readFileSync(f, 'utf8');
const r = (a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a.slice(0, 80)); s = s.replace(a, () => b); };

// ---------- 1. the two palettes ----------
const a = s.indexOf('/* Galaxy Relax v4.');
const b = s.indexOf('* { box-sizing: border-box;');
if (a < 0 || b < 0) throw new Error('palette block not found');
const head = `/* Galaxy Relax v5. Two themes, one set of rules:
 *   LIGHT "Ivory Rose Luxury" (default): ivory + blush, deep rose and rich gold accents, my bubbles rose-to-gold, theirs clean white glass.
 *   DARK  "Black & Gold":                deep black, the same rose + gold accents, softly lit glass.
 * Naming: --gold / --gold-d are the ACCENT (deep rose in Light, soft rose in Dark); --g2 is the real gold.
 * Mobile: list -> conversation. Desktop: its own layout (icon rail with labels + one wide conversation card + profile card). */
@font-face { font-family: "Sora"; font-style: normal; font-weight: 400 700; font-display: swap; src: url("../fonts/sora.woff2") format("woff2"); }
@font-face { font-family: "Manrope"; font-style: normal; font-weight: 400 700; font-display: swap; src: url("../fonts/manrope.woff2") format("woff2"); }

:root {
  --head: "Sora", "Segoe UI", system-ui, sans-serif; --body: "Manrope", "Segoe UI", system-ui, sans-serif;
  --spring: cubic-bezier(.34, 1.56, .64, 1); --ease: cubic-bezier(.22, .9, .3, 1);
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --green: #34D27B;
  /* LIGHT: Ivory Rose Luxury */
  --bg: #FBF7F2; --bg2: #F3D9D6; --ink: #1F1A17; --mute: #6F645D; --mute2: #5B514A; --line: rgba(31, 26, 23, .08); --line2: rgba(31, 26, 23, .16);
  --gold: #B76E79; --gold-d: #9C4F60; --g2: #B8893B; --accent-ink: #FFFFFF; --danger: #C8435A; --tick: #2F80D0; --link: #9C4F60;
  --page: linear-gradient(180deg, #DCE6F1 0%, #E8DFEC 26%, #F3DCE0 52%, #F7D9CC 78%, #FBE5CE 100%);
  --glass: linear-gradient(180deg, rgba(255, 255, 255, .78), rgba(255, 255, 255, .5)); --glass-solid: #FFFFFF;
  --glass-ring: inset 0 1px 0 rgba(255, 255, 255, .95), 0 0 0 1px rgba(255, 255, 255, .8);
  --glass-drop: 0 26px 60px -30px rgba(150, 80, 90, .45);
  --blur: blur(22px) saturate(1.5);
  --bubble-in: linear-gradient(180deg, rgba(255, 255, 255, .97), rgba(255, 255, 255, .9));
  --bubble-in-ring: 0 0 0 1px #fff, 0 12px 28px -12px rgba(120, 70, 70, .38);
  --bubble-out: linear-gradient(135deg, #AA5A6B 0%, #A06452 55%, #977028 100%);
  --bubble-out-ring: inset 0 1px 0 rgba(255, 255, 255, .28), 0 14px 30px -12px rgba(150, 70, 90, .55);
  --time: #6F645D; --quote: rgba(255, 255, 255, .55); --chip: #fff; --chip-ring: 0 0 0 1px rgba(183, 110, 121, .6), 0 8px 16px -8px rgba(120, 70, 70, .5);
  --send: linear-gradient(135deg, #C27A84, #B8893B); --send-ink: #fff; --send-shadow: 0 8px 18px -8px rgba(150, 80, 90, .7), inset 0 1px 0 rgba(255, 255, 255, .5);
  --av: linear-gradient(145deg, #CE8E98, #B8893B); --av-ink: #FFFDF8; --av-shadow: 0 6px 14px -6px rgba(150, 80, 90, .6), inset 0 1px 0 rgba(255, 255, 255, .5);
  --head-bg: linear-gradient(180deg, rgba(251, 247, 242, .94), rgba(251, 247, 242, .74)); --head-line: 0 1px 0 rgba(31, 26, 23, .06);
  --fld: rgba(255, 255, 255, .72); --sheet: linear-gradient(180deg, #FFFFFF, #FBF6F0); --overlay: rgba(50, 30, 30, .35); --toast: #2A2220; --toast-ink: #FBF7F2;
  --o1: #F3D9D6; --o2: #F7E3C4; --o3: #E8D6F0; --oA: .85;
  --hl: rgba(183, 110, 121, .35); --scroll: rgba(111, 100, 93, .35);
  color-scheme: light;
}
:root[data-theme="dark"] {
  --bg: #0A0A0C; --bg2: #151517; --ink: #F4EFE6; --mute: #A6A29B; --mute2: #BDB8B0; --line: rgba(244, 239, 230, .08); --line2: rgba(244, 239, 230, .16);
  --gold: #D08A94; --gold-d: #E3A3AC; --g2: #D4AF37; --accent-ink: #17120a; --danger: #FF7A8A; --tick: #6DB6FF; --link: #E3A3AC;
  --page: radial-gradient(70% 50% at 12% 0%, rgba(208, 138, 148, .09), transparent 70%), radial-gradient(60% 50% at 100% 100%, rgba(212, 175, 55, .08), transparent 70%), linear-gradient(180deg, #0A0A0C, #121214);
  --glass: linear-gradient(180deg, rgba(255, 255, 255, .08), rgba(255, 255, 255, .04)); --glass-solid: #1C1C20;
  --glass-ring: inset 0 1px 0 rgba(255, 255, 255, .12), 0 0 0 1px rgba(255, 255, 255, .08);
  --glass-drop: 0 30px 70px -34px #000;
  --blur: blur(22px) saturate(1.3);
  --bubble-in: linear-gradient(180deg, rgba(255, 255, 255, .11), rgba(255, 255, 255, .06));
  --bubble-in-ring: inset 0 1px 0 rgba(255, 255, 255, .13), 0 0 0 1px rgba(255, 255, 255, .09), 0 12px 26px -14px #000;
  --bubble-out: linear-gradient(135deg, #8C4658 0%, #85533F 55%, #7E5E1E 100%);
  --bubble-out-ring: inset 0 1px 0 rgba(255, 255, 255, .2), 0 0 0 1px rgba(212, 175, 55, .3), 0 14px 30px -14px rgba(212, 140, 120, .4);
  --time: rgba(244, 239, 230, .6); --quote: rgba(0, 0, 0, .3); --chip: #1c1c20; --chip-ring: 0 0 0 1px rgba(212, 175, 55, .45), 0 8px 16px -8px #000;
  --send: linear-gradient(135deg, #D8909A, #D4AF37); --send-ink: #1a1405; --send-shadow: 0 8px 20px -8px rgba(212, 150, 130, .6), inset 0 1px 0 rgba(255, 255, 255, .35);
  --av: linear-gradient(145deg, #D8909A, #C9A13A); --av-ink: #1a1405; --av-shadow: 0 6px 16px -6px rgba(212, 150, 130, .5), inset 0 1px 0 rgba(255, 255, 255, .35);
  --head-bg: linear-gradient(180deg, rgba(10, 10, 12, .9), rgba(10, 10, 12, .62)); --head-line: 0 1px 0 rgba(255, 255, 255, .07);
  --fld: rgba(255, 255, 255, .06); --sheet: linear-gradient(180deg, #1B1B1F, #141417); --overlay: rgba(0, 0, 0, .6); --toast: #2B2B30; --toast-ink: #F4EFE6;
  --o1: #D08A94; --o2: #D4AF37; --o3: #D08A94; --oA: .11;
  --hl: rgba(208, 138, 148, .4); --scroll: rgba(166, 162, 155, .35);
  color-scheme: dark;
}

`;
s = head + s.slice(b);

// ---------- 2. warm the brown/champagne tints into rose ----------
s = s.split('201, 169, 110').join('183, 110, 121');
s = s.split('rgba(130, 100, 60').join('rgba(150, 80, 90');
s = s.split('rgba(150, 112, 50').join('rgba(150, 70, 85');
s = s.split('rgba(120, 90, 40').join('rgba(140, 70, 80');
s = s.split('rgba(140, 104, 60').join('rgba(150, 80, 90');
s = s.split('rgba(255, 238, 205, .75)').join('rgba(255, 232, 214, .7)');

// ---------- 3. the sky ----------
r('#decoy { position: fixed; inset: 0; z-index: 1500; overflow: hidden; touch-action: none; background: #07070A; }',
  '#decoy { position: fixed; inset: 0; z-index: 1500; overflow: hidden; touch-action: none; background: #07070A; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }');
r('linear-gradient(180deg, #C8DFF3 0%, #DCE2F3 24%, #F0DAEA 46%, #F8D6D9 66%, #FBD9C6 84%, #FDE8D3 100%)', 'linear-gradient(180deg, #D3E3F1 0%, #E4DEEE 22%, #F0DAE4 42%, #F3D9D6 62%, #F7D6C6 80%, #FBE5CE 100%)');
r(':root[data-theme="light"] .dc-star svg { color: #D6B676; filter: drop-shadow(0 0 6px rgba(183, 110, 121, .9)); }', ':root[data-theme="light"] .dc-star svg { color: #D9A94E; filter: drop-shadow(0 0 6px rgba(184, 137, 59, .9)); }');
r('.dc-pill:focus-within { box-shadow: var(--glass-ring), 0 0 0 2px var(--gold), 0 0 30px -6px var(--gold); }', '.dc-pill:focus-within { box-shadow: var(--glass-ring), 0 0 0 2px var(--g2), 0 0 30px -6px var(--g2); }');
r('#decoy.in-fade { animation: decoyFade .7s var(--ease); }', `#decoy.in-fade { animation: decoyFade .7s var(--ease); }
#decoy.warping .dc-warp { animation: warpIn .46s cubic-bezier(.5, 0, .9, .4) forwards; }
#decoy.warping .dc-top, #decoy.warping .dc-hint, #decoy.warping .dc-field, #decoy.warping .dc-star { opacity: 0; transform: translateY(10px) scale(.97); transition: opacity .25s, transform .45s var(--ease); }
#decoy.leaving { opacity: 0; transition: opacity .3s var(--ease); pointer-events: none; }
@keyframes warpIn { 0% { opacity: 0; transform: scale(.5); } 55% { opacity: .85; } 100% { opacity: 1; transform: scale(1.7); } }
#app.app-in { animation: appIn .55s var(--spring) both; }
@keyframes appIn { 0% { opacity: 0; transform: scale(1.14); filter: blur(12px); } 55% { opacity: 1; filter: blur(0); } 100% { opacity: 1; transform: none; filter: none; } }`);
r('@keyframes decoyFade { from { opacity: 0; transform: scale(1.04); filter: blur(6px); } to { opacity: 1; transform: none; filter: none; } }', '@keyframes decoyFade { from { opacity: 0; transform: scale(1.1); filter: blur(8px); } to { opacity: 1; transform: none; filter: none; } }');

// ---------- 4. messages: white text on my rose-gold bubbles, clean white glass for theirs ----------
r('.row.out .bubble { background: var(--bubble-out); box-shadow: var(--bubble-out-ring); border-radius: 22px 22px 7px 22px; }', `.row.out .bubble { background: var(--bubble-out); box-shadow: var(--bubble-out-ring); border-radius: 22px 22px 7px 22px; color: #fff; }
.row.out .meta { color: rgba(255, 255, 255, .86); }
.row.out .tick.t0, .row.out .tick.t1, .row.out .tick.pending { color: rgba(255, 255, 255, .82); }
.row.out .tick.t2 { color: #C7E8FF; }
.row.out .quote { background: rgba(255, 255, 255, .18); border-left-color: #fff; }
.row.out .q-name { color: #fff; } .row.out .q-text { color: rgba(255, 255, 255, .88); }
.row.out .bubble a { color: #fff; text-decoration: underline; }
.row.out .text.undec, .row.out .del-txt { color: rgba(255, 255, 255, .8); }
.row.out .file-card { background: rgba(255, 255, 255, .18); } .row.out .fc-size, .row.out .v-dur { color: rgba(255, 255, 255, .9); }
.row.out .voice-btn { background: #fff; color: #9C4F60; box-shadow: none; }
.row.out .v-bar { background: rgba(255, 255, 255, .35); } .row.out .v-bar i { background: #fff; }
.row.out .m-star .ic { fill: #fff; stroke: #fff; }
.row.out .bubble.big-emoji .meta { color: var(--time); }
.row.out .retry { color: #fff; text-decoration: underline; }`);
r('.rx.mine { box-shadow: 0 0 0 1px var(--gold), 0 0 14px -2px var(--gold); }', '.rx.mine { box-shadow: 0 0 0 1px var(--gold), 0 0 14px -2px var(--gold); }\n.row.vanish { animation: vanish .42s var(--ease) forwards; pointer-events: none; }\n@keyframes vanish { to { opacity: 0; transform: scale(.9) translateY(-6px); filter: blur(5px); } }');

// ---------- 5. jump to latest: glides in with a spring, shows the unread count ----------
r(/\.scroll-down \{[^\n]*\n/.exec(s)[0], `.scroll-down { position: absolute; right: 16px; bottom: 16px; width: 46px; height: 46px; border-radius: 50%; background: var(--glass); backdrop-filter: var(--blur); -webkit-backdrop-filter: var(--blur); box-shadow: var(--glass-ring), 0 14px 26px -10px rgba(120, 60, 70, .5); color: var(--gold); display: flex; align-items: center; justify-content: center; z-index: 5; transform: translateY(34px) scale(.5); opacity: 0; pointer-events: none; transition: transform .6s var(--spring), opacity .25s; }
.scroll-down.on { transform: none; opacity: 1; pointer-events: auto; }
.scroll-down.on:active { transform: scale(.92); transition-duration: .08s; }
.scroll-down .ic { width: 22px; height: 22px; stroke-width: 2.2; }
`);
r(/\.scroll-down b \{[^\n]*\n/.exec(s)[0], `.scroll-down b { position: absolute; top: -7px; right: -4px; background: #8F6A24; color: #fff; border-radius: 11px; min-width: 22px; height: 22px; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; padding: 0 6px; }
:root[data-theme="dark"] .scroll-down b { background: #D4AF37; color: #17120a; }
`);

// ---------- 6. composer: a floating glass bar, lifted, no line under it ----------
r('.composer { flex: none; position: relative; padding: 6px 12px calc(14px + var(--safe-b)); z-index: 4; }', '.composer { flex: none; position: relative; padding: 6px 12px calc(16px + var(--safe-b)); z-index: 4; background: none; border: 0; box-shadow: none; }');
r('box-shadow: var(--glass-ring), 0 22px 46px -20px rgba(150, 80, 90, .5); transition: box-shadow .25s; }', 'box-shadow: var(--glass-ring), 0 22px 46px -16px rgba(150, 70, 85, .5); transition: box-shadow .25s; }');
r('.comp-row:focus-within { box-shadow: var(--glass-ring), 0 0 0 2px var(--gold), 0 0 26px -8px var(--gold); }', '.comp-row:focus-within { box-shadow: var(--glass-ring), 0 0 0 2px var(--gold), 0 0 26px -8px var(--gold); }');

// ---------- 7. the "safe on the server" pill, hold ring, empty photos ----------
s += `
/* ---------- v5 additions ---------- */
.safe-pill { align-self: center; display: inline-flex; align-items: center; gap: 7px; margin: 6px 0 10px; padding: 7px 14px; border-radius: 16px; font: 600 12px var(--body); color: var(--mute2); background: var(--glass); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: var(--glass-ring); animation: popIn .5s var(--spring) both; user-select: none; }
.safe-pill .ic { width: 14px; height: 14px; color: var(--gold); }
.hold-ring { position: fixed; z-index: 5000; width: 64px; height: 64px; pointer-events: none; opacity: 0; transform: scale(.6); transition: opacity .2s, transform .4s var(--spring); filter: drop-shadow(0 6px 14px rgba(120, 60, 70, .4)); }
.hold-ring.on { opacity: 1; transform: none; }
.hold-ring svg { width: 100%; height: 100%; display: block; }
.hold-ring circle { fill: none; stroke-width: 4; }
.hold-ring .trk { stroke: rgba(127, 120, 110, .35); }
.hold-ring .arc { stroke: var(--gold); stroke-linecap: round; stroke-dasharray: 163.4; stroke-dashoffset: 163.4; transform: rotate(-90deg); transform-origin: 50% 50%; }
.hold-ring.on .arc { animation: ringFill 2.65s linear forwards; }
@keyframes ringFill { to { stroke-dashoffset: 0; } }
/* nothing in the private area can be selected or long-press-menu'd by accident while the 3 second press is the panic gesture */
.ch-head, .sb-head, .rail, .msgs, .msgs-wrap, .row, .sep, .safe-pill { -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
.text, .bubble .text { -webkit-touch-callout: none; }
.shared-empty { align-self: stretch; margin-top: 10px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 18px 12px 10px; }
.shared-empty .se-art svg { width: 132px; height: 96px; display: block; margin-bottom: 8px; }
.shared-empty b { font: 600 14px var(--head); letter-spacing: -.01em; }
.shared-empty span:last-child { color: var(--mute); font: 500 12.5px var(--body); }
.rail { z-index: 8; }
.rail-btn { position: relative; }
.rail-btn .ri { display: block; line-height: 0; }
.rail-btn .rl { display: none; }
`;

// ---------- 8. desktop: rail with labels + tooltips ----------
r('#app { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 24px; padding: 28px; background: var(--page); }', '#app { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 24px; padding: 28px; background: var(--page); }');
r('.rail-btn { width: 48px; height: 48px; border-radius: 16px; display: grid; place-items: center; color: var(--mute); }', `.rail-btn { width: 72px; height: 62px; border-radius: 18px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; color: var(--mute); }
  .rail-btn .rl { display: block; font: 600 10.5px var(--body); letter-spacing: .03em; }
  .rail-btn[data-tip]:hover::after, .rail-me[data-tip]:hover::after { content: attr(data-tip); position: absolute; left: calc(100% + 14px); top: 50%; transform: translateY(-50%); white-space: nowrap; padding: 7px 12px; border-radius: 12px; font: 600 12px var(--body); color: var(--toast-ink); background: var(--toast); box-shadow: 0 12px 24px -10px rgba(0, 0, 0, .45); pointer-events: none; animation: tipIn .25s var(--spring) both; }
  @keyframes tipIn { from { opacity: 0; transform: translate(-6px, -50%) scale(.92); } to { opacity: 1; transform: translateY(-50%); } }
  .rail-me { position: relative; }`);
r('#app { grid-template-columns: 76px minmax(0, 1fr) 360px; }', '#app { grid-template-columns: 92px minmax(0, 1fr) 360px; }');

fs.writeFileSync(f, s);
console.log('style.css patched');
