/* BrainSkillz: helpers shared by the mini-games. */
(function () {
  const BS = (window.BS = window.BS || {});
  BS.games = BS.games || {};
  const gx = (BS.gx = {});
  /** A bag that remembers timers/listeners so destroy() can drop them all. */
  gx.bag = function () {
    const t = [], i = [], r = [], l = [];
    return {
      timeout(fn, ms) { const id = setTimeout(fn, ms); t.push(id); return id; },
      interval(fn, ms) { const id = setInterval(fn, ms); i.push(id); return id; },
      raf(fn) { let id = 0, on = true; const loop = (now) => { if (!on) return; fn(now); id = requestAnimationFrame(loop); }; id = requestAnimationFrame(loop); const stop = () => { on = false; cancelAnimationFrame(id); }; r.push(stop); return stop; },
      on(el, ev, fn, o) { el.addEventListener(ev, fn, o); l.push([el, ev, fn, o]); },
      clear() { t.forEach(clearTimeout); i.forEach(clearInterval); r.forEach((s) => s()); l.forEach(([el, ev, fn, o]) => el.removeEventListener(ev, fn, o)); t.length = i.length = r.length = l.length = 0; },
    };
  };
  /** Fast tap: pointerdown on touch/mouse; keyboard Enter/Space for desktop. */
  gx.tap = function (bag, el, fn) {
    bag.on(el, 'pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); fn(e); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
  };
  /** Fire a real tap on an element (used by the bots). */
  gx.fire = function (el) { if (!el) return; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'touch' })); };
  gx.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /** Size of the play area once the browser has laid it out. */
  gx.size = function (body) { const b = body.getBoundingClientRect(); return { w: Math.max(200, b.width), h: Math.max(240, b.height) }; };
  gx.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  gx.lerp = (a, b, t) => a + (b - a) * t;
})();
/* shapes (own simple set) */
(function () {
  const BS = window.BS, gx = BS.gx;
  gx.COLS = ['var(--ink)', '#6C7BC4', '#4CA383', '#D58A66', '#A98BC9'];
  const SH = {
    circle: '<circle cx="12" cy="12" r="7.6"/>',
    square: '<rect x="4.6" y="4.6" width="14.8" height="14.8" rx="3"/>',
    triangle: '<path d="M12 4.8 19.6 18.6H4.4Z"/>',
    diamond: '<path d="M12 3.6 20.4 12 12 20.4 3.6 12Z"/>',
    hexagon: '<path d="M12 3.6l7.2 4.2v8.4L12 20.4l-7.2-4.2V7.8Z"/>',
    cross: '<path d="M9.6 4.4h4.8v5.2h5.2v4.8h-5.2v5.2H9.6v-5.2H4.4V9.6h5.2Z"/>',
    drop: '<path d="M12 3.8c3.3 4 5.8 6.7 5.8 9.9a5.8 5.8 0 0 1-11.6 0c0-3.2 2.5-5.9 5.8-9.9Z"/>',
    star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4-4 5.6-.8Z"/>',
    moon: '<path d="M18.8 14.4A7.6 7.6 0 0 1 9.6 5.2a7.6 7.6 0 1 0 9.2 9.2Z"/>',
  };
  gx.SHAPES = Object.keys(SH);
  const attrs = (c, m) => (m === 'fill' ? 'fill="' + c + '" stroke="' + c + '" stroke-width="1.6"' : m === 'line' ? 'fill="none" stroke="' + c + '" stroke-width="1.7"' : 'fill="' + c + '" fill-opacity=".16" stroke="' + c + '" stroke-opacity=".3" stroke-width="1.2"');
  /** inner <g> (24 x 24 box) to place inside another svg */
  gx.shapeInner = (name, color, mode) => '<g stroke-linejoin="round" ' + attrs(color || 'var(--ink)', mode || 'fill') + '>' + (SH[name] || SH.circle) + '</g>';
  /** svg string. mode: 'fill' | 'line' | 'shadow'. color: css colour. */
  gx.shape = function (name, color, size, mode, rot) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 40) + '" height="' + (size || 40) + '" stroke-linejoin="round" ' + attrs(color || 'var(--ink)', mode || 'fill') + (rot ? ' style="transform:rotate(' + rot + 'deg)"' : '') + ' aria-hidden="true">' + (SH[name] || SH.circle) + '</svg>';
  };
  /** square play area for an n x n grid inside body */
  gx.gridBox = function (body, n, gap, className) {
    const b = body.getBoundingClientRect(), side = Math.floor(Math.min(b.width, b.height, 520));
    const g = document.createElement('div');
    g.className = className || '';
    Object.assign(g.style, { display: 'grid', gridTemplateColumns: 'repeat(' + n + ', 1fr)', gridTemplateRows: 'repeat(' + n + ', 1fr)', gap: gap + 'px', width: side + 'px', height: side + 'px', touchAction: 'manipulation' });
    body.append(g); return g;
  };
  gx.tileCss = { width: '100%', height: '100%', minWidth: 0, border: '1.5px solid var(--hair)', background: 'var(--surface)', borderRadius: '16px', boxShadow: 'var(--shadow-s)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform .26s var(--spring), background .2s, opacity .25s', padding: 0 };
})();
