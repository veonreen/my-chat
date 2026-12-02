/* Reflex: solid circles pop up, tap them fast. Hollow squares are decoys: leave them. A missed circle costs time. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const need = (d) => Math.min(20, 8 + Math.floor(d * 1.2));
  const gap = (d) => Math.max(430, 780 - d * 34);
  const ratio = (d) => Math.min(0.42, 0.14 + d * 0.03);
  BS.games.reflex = {
    title: 'Reflex',
    rule: () => 'Tap the solid circles. Leave the squares.',
    limit: (d) => (need(d) / (1 - ratio(d))) * gap(d) / 1000 * 1.45 + 7,
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, T = need(ctx.d), G = ctx.d < 5 ? 3 : 4, step = gap(ctx.d), life = Math.round(step * 1.75), dr = ratio(ctx.d);
      const wrap = gx.gridBox(ctx.body, G, 10), cells = [];
      for (let i = 0; i < G * G; i++) { const c = h('div', { style: { borderRadius: '16px', border: '1.5px solid var(--hair)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', background: 'color-mix(in srgb, var(--surface) 55%, transparent)', touchAction: 'manipulation' } }); wrap.append(c); cells.push({ el: c, item: null }); }
      let hits = 0, over = false, botSpeed = null;
      const clear = (cell) => { if (cell.item) { clearTimeout(cell.item.t); cell.item.el.remove(); cell.item = null; } };
      const spawn = () => {
        if (over) return;
        if (!ctx.paused()) {
          const free = cells.filter((c) => !c.item);
          if (free.length) {
            const cell = free[rng.int(free.length)], decoy = rng() < dr;
            const el = h('button', { class: decoy ? 'rf decoy' : 'rf target', 'data-kind': decoy ? 'decoy' : 'target', 'aria-label': decoy ? 'Square' : 'Circle', style: { position: 'absolute', inset: '14%', border: decoy ? '3px solid var(--muted)' : 0, borderRadius: decoy ? '14px' : '50%', background: decoy ? 'transparent' : 'var(--ink)', padding: 0, boxShadow: decoy ? 'none' : 'var(--shadow-s)', touchAction: 'manipulation' } });
            const item = { el, decoy, t: 0 }; cell.item = item; cell.el.append(el);
            BS.anim(el, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 220);
            gx.tap(bag, el, () => tapIt(cell, item));
            item.t = setTimeout(() => { if (cell.item !== item || over) return; if (!decoy) ctx.wrong(cell.el); clear(cell); }, life);
            if (botSpeed != null && !decoy) setTimeout(() => { if (cell.item === item) gx.fire(el); }, botSpeed);
          }
        }
        bag.timeout(spawn, step * (0.85 + rng() * 0.3));
      };
      const tapIt = (cell, item) => {
        if (over || cell.item !== item) return;
        if (item.decoy) { ctx.wrong(cell.el); clear(cell); return; }
        hits++; ctx.right(null); ctx.progress(hits / T); clear(cell);
        if (hits >= T) { over = true; cells.forEach(clear); ctx.done(); }
      };
      bag.timeout(spawn, 600);
      return { destroy() { over = true; bag.clear(); cells.forEach((c) => { if (c.item) clearTimeout(c.item.t); }); wrap.remove(); }, freeze() { over = true; }, bot(o) { botSpeed = o.speed || 0; } };
    },
  };
})();
