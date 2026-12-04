/* BrainSkillz: helpers shared by the mini-games.
 * A mini-game is BS.games[id] = { plan(rng, d, round, rounds, variant) -> spec { say, hint?, limit (s), bg? }, mount(ctx) -> { destroy(), bot(opts), freeze(), ahead?(share) }, manualStart? }
 * ahead(share): right after mount, put the round part-way (share 0..1 of the steps done; a watch-first game jumps to its answer step).
 * Used when the game is dropped into mid-round (play.js startMidway). It must never finish the round. */
(function () {
  const BS = (window.BS = window.BS || {});
  BS.games = BS.games || {};
  const h = BS.h;
  const gx = (BS.gx = {});

  gx.C = { blue: '#2196F3', red: '#F44336', green: '#4CAF50', lime: '#8BC34A', brown: '#795548', purple: '#9C27B0', orange: '#FF9800', teal: '#009688', yellow: '#FDD835', indigo: '#3F51B5', pink: '#E91E63', black: '#222222', deep: '#FF5722' };
  gx.COLOR_NAMES = ['blue', 'red', 'green', 'brown', 'purple', 'orange', 'yellow', 'pink'];
  gx.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  gx.wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /** A bag that remembers timers/listeners so destroy() can drop them all. after() only counts time while the game is not paused. */
  gx.bag = function (ctx) {
    const rafs = [], l = [];
    let dead = false;
    const bag = {
      raf(fn) { let id = 0, on = true, last = 0; const loop = (now) => { if (!on || dead) return; const dt = Math.min(60, now - (last || now)); last = now; if (!ctx || !ctx.paused()) fn(dt, now); id = requestAnimationFrame(loop); }; id = requestAnimationFrame(loop); const stop = () => { on = false; cancelAnimationFrame(id); }; rafs.push(stop); return stop; },
      after(ms, fn) {
        if (ctx && ctx.preview) return () => {};
        let left = ctx ? ctx.t(ms) : ms;
        const stop = bag.raf((dt) => { left -= dt; if (left <= 0) { stop(); fn(); } });
        return stop;
      },
      on(el, ev, fn, o) { el.addEventListener(ev, fn, o); l.push([el, ev, fn, o]); },
      clear() { dead = true; rafs.forEach((s) => s()); l.forEach(([el, ev, fn, o]) => el.removeEventListener(ev, fn, o)); rafs.length = l.length = 0; },
    };
    return bag;
  };
  /** Fast tap: pointerdown on touch/mouse; keyboard Enter/Space for desktop. */
  gx.tap = function (bag, el, fn) {
    bag.on(el, 'pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); fn(e); });
    bag.on(el, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
  };
  /** Fire a real tap on an element (used by the bots). */
  gx.fire = function (el) { if (!el) return; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'touch' })); };
  /** Bot helper: wait until cond() is true (or give up after ms). */
  gx.until = async function (cond, ms) { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > (ms || 20000)) return false; await gx.wait(15); } return true; };
  gx.size = (el) => ({ w: el.clientWidth || 360, h: el.clientHeight || 593 });

  /** Full-screen grid of cells. Returns { el, cells } */
  gx.grid = function (parent, cols, rows, cls, make) {
    const el = h('div', { class: 'g-grid ' + (cls || ''), style: { gridTemplateColumns: 'repeat(' + cols + ', 1fr)', gridTemplateRows: 'repeat(' + rows + ', 1fr)' } });
    const cells = [];
    for (let i = 0; i < cols * rows; i++) { const c = h('button', { class: 'g-cell', 'data-i': i, 'aria-label': 'Item ' + (i + 1) }); if (make) make(c, i, i % cols, Math.floor(i / cols)); el.append(c); cells.push(c); }
    parent.append(el);
    return { el, cells, cols, rows };
  };
  /** How many of n steps are already done when a round is entered part-way: at least 1, never all of them. */
  gx.part = (n, share) => gx.clamp(Math.round(n * share), 1, Math.max(1, n - 2));
  /** Diagonal wave: cells pop in one after another. */
  gx.wave = function (ctx, grid) {
    if (ctx.preview || ctx.mid || BS.autoBot || BS.reduced()) return;
    grid.cells.forEach((c, i) => c.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.08)', offset: 0.75 }, { transform: 'scale(1)' }], { duration: 260, delay: ((i % grid.cols) + Math.floor(i / grid.cols)) * 28, easing: 'ease-out', fill: 'backwards' }));
  };
  /** Numeric pad 1-9, clear, 0, OK. */
  gx.keypad = function (bag, parent, opts) {
    let v = '';
    const o = opts || {};
    const out = h('span', { class: 'g-pad-val', 'data-val': '' }, o.empty || 'How much?');
    const head = h('div', { class: 'g-pad-head' }, out, o.suffix ? h('b', {}, o.suffix) : null);
    const pad = h('div', { class: 'g-pad' });
    const show = () => { out.textContent = v || o.empty || 'How much?'; out.classList.toggle('has', !!v); };
    const key = (k) => {
      if (k === 'c') v = ''; else if (k === 'ok') { if (v && o.onOk) o.onOk(Number(v)); return; } else if (v.length < 3) v = String(Number(v + k));
      BS.audio.sfx('tap'); show();
    };
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'c', '0', 'ok'].forEach((k) => {
      const b = h('button', { class: 'g-key' + (k === 'c' || k === 'ok' ? ' act' : ''), 'data-key': k, 'aria-label': k === 'c' ? 'Clear' : k === 'ok' ? 'OK' : k, html: k === 'c' ? BS.art.glyph('x', 20) : k === 'ok' ? BS.art.glyph('check', 22) : k });
      gx.tap(bag, b, () => key(k)); pad.append(b);
    });
    parent.append(head, pad);
    return { head, pad, async type(n) { key('c'); for (const ch of String(n)) { await gx.wait(5); gx.fire(pad.querySelector('[data-key="' + ch + '"]')); } await gx.wait(5); gx.fire(pad.querySelector('[data-key="ok"]')); } };
  };
  /** ( - ) n ( + )                (ok) */
  gx.stepper = function (bag, parent, onOk) {
    let v = 0;
    const out = h('span', { class: 'g-step-val', 'data-val': '' }, '0');
    const mk = (act, icon) => h('button', { class: 'g-step', 'data-step': act, 'aria-label': act, html: BS.art.glyph(icon, 22) });
    const minus = mk('minus', 'minus'), plus = mk('plus', 'plus'), ok = mk('ok', 'check');
    const set = (x) => { v = gx.clamp(x, 0, 99); out.textContent = v; };
    gx.tap(bag, minus, () => { set(v - 1); BS.audio.sfx('tap'); });
    gx.tap(bag, plus, () => { set(v + 1); BS.audio.sfx('tap'); });
    gx.tap(bag, ok, () => onOk(v));
    const el = h('div', { class: 'g-stepper' }, minus, out, plus, h('span', { class: 'grow' }), ok);
    parent.append(el);
    return { el, ok, set, async answer(n) { set(0); for (let i = 0; i < n; i++) { gx.fire(plus); } await gx.wait(10); gx.fire(ok); } };
  };
  /** Orange answer buttons (2 columns). items: [{ label, value }] */
  gx.choices = function (bag, parent, items, onPick, cls) {
    const el = h('div', { class: 'g-choices ' + (cls || '') });
    const btns = items.map((it) => { const b = h('button', { class: 'g-ob g-choice', 'data-v': String(it.value) }, it.html ? h('span', { html: it.html }) : it.label); gx.tap(bag, b, () => onPick(it.value, b)); el.append(b); return b; });
    parent.append(el);
    return { el, btns, byValue: (v) => btns.find((b) => b.dataset.v === String(v)) };
  };
})();
