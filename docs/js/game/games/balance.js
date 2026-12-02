/* Balance Logic: scales show which of two objects is heavier. Put the objects in order, lightest to heaviest. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const count = (d) => (d < 3 ? 3 : d < 6 ? 4 : 5);
  const SH = ['circle', 'square', 'triangle', 'diamond', 'hexagon'];
  const obj = (i, s) => gx.shape(SH[i], gx.COLS[i], s || 34, 'fill');
  BS.games.balance = {
    title: 'Balance Logic',
    rule: () => 'Order the objects from lightest to heaviest.',
    limit: (d) => count(d) * 10 + 14,
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, n = count(ctx.d);
      const rank = rng.shuffle(Array.from({ length: n }, (_, i) => i));         // rank[0] lightest .. rank[n-1] heaviest (object ids)
      let cmps = []; for (let r = 0; r < n - 1; r++) cmps.push([rank[r], rank[r + 1]]);   // [light, heavy]
      if (ctx.d >= 4 && n >= 4) cmps.push([rank[0], rank[2]]);
      cmps = rng.shuffle(cmps);
      const H = gx.size(ctx.body).h, rowH = Math.max(46, Math.min(66, Math.floor((H - 210) / cmps.length)));
      const scales = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', alignItems: 'center' } });
      cmps.forEach(([light, heavy]) => {
        const leftHeavy = rng() < 0.5, L = leftHeavy ? heavy : light, R = leftHeavy ? light : heavy, yl = leftHeavy ? 14 : 2, yr = leftHeavy ? 2 : 14;
        scales.append(h('div', { class: 'sc', style: { height: rowH + 'px', width: '100%', maxWidth: '300px' }, html: '<svg viewBox="0 0 300 66" width="100%" height="100%" aria-hidden="true"><path d="M150 44 138 62h24Z" fill="var(--muted)" opacity=".5"/><path d="M52 ' + (yl + 34) + ' L248 ' + (yr + 34) + '" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" fill="none"/><g transform="translate(34 ' + yl + ') scale(1.3)">' + gx.shapeInner(SH[L], gx.COLS[L]) + '</g><g transform="translate(234 ' + yr + ') scale(1.3)">' + gx.shapeInner(SH[R], gx.COLS[R]) + '</g></svg>' }));
      });
      const slots = h('div', { style: { display: 'flex', gap: '8px', width: '100%', justifyContent: 'center' } });
      const chips = h('div', { style: { display: 'flex', gap: '12px', width: '100%', justifyContent: 'center', flexWrap: 'wrap' } });
      const labels = h('div', { class: 't12 muted', style: { display: 'flex', justifyContent: 'space-between', width: (n * 56 + (n - 1) * 8) + 'px', margin: '0 auto 8px' } }, h('span', {}, 'Lightest'), h('span', {}, 'Heaviest'));
      const placed = [], slotEls = [], chipEls = {};
      for (let i = 0; i < n; i++) { const s = h('button', { class: 'slot', 'data-slot': i, 'aria-label': 'Slot ' + (i + 1), style: { width: '56px', height: '56px', borderRadius: '16px', border: '1.5px dashed var(--muted)', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 } }); gx.tap(bag, s, () => unplace(i)); slots.append(s); slotEls.push(s); }
      for (let i = 0; i < n; i++) { const c = h('button', { class: 'chip', 'data-obj': i, 'aria-label': 'Object ' + SH[i], html: obj(i), style: Object.assign({}, gx.tileCss, { width: '56px', height: '56px' }) }); gx.tap(bag, c, () => place(i)); chips.append(c); chipEls[i] = c; }
      const box = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', alignItems: 'center', justifyContent: 'center' } }, scales, h('div', { style: { width: '100%' } }, labels, slots), chips);
      ctx.body.append(box);
      let locked = false;
      const draw = () => {
        slotEls.forEach((s, i) => { const o = placed[i]; s.innerHTML = o == null ? '' : obj(o, 30); s.style.borderStyle = o == null ? 'dashed' : 'solid'; s.style.borderColor = o == null ? 'var(--muted)' : 'var(--ink)'; });
        Object.keys(chipEls).forEach((k) => { chipEls[k].style.opacity = placed.includes(+k) ? '.25' : '1'; chipEls[k].style.pointerEvents = placed.includes(+k) ? 'none' : ''; });
      };
      const place = (o) => { if (locked || placed.length >= n || placed.includes(o)) return; placed.push(o); BS.audio.sfx('tap'); draw(); if (placed.length === n) check(); };
      const unplace = (i) => { if (locked || i >= placed.length) return; placed.splice(i, 1); draw(); };
      const check = () => {
        const ok = placed.every((o, i) => o === rank[i]);
        if (ok) { locked = true; ctx.right(slots); ctx.progress(1); bag.timeout(() => ctx.done(), 200); }
        else { ctx.wrong(slots); ctx.progress(0.4); bag.timeout(() => { placed.length = 0; draw(); }, 280); }
      };
      draw();
      return { destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot(o) { await gx.wait(100); for (const id of rank) { await gx.wait(o.speed || 0); gx.fire(chipEls[id]); } } };
    },
  };
})();
