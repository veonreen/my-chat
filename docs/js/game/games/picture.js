/* Match the Picture: look at the picture, then find the identical one among near copies. Later levels hide the picture after a moment. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const SHP = ['circle', 'square', 'triangle', 'diamond', 'cross', 'drop'];
  const opts = (d) => Math.min(6, 3 + Math.floor(d / 2.2));
  const showMs = (d) => (d < 3 ? 0 : Math.max(900, 2700 - d * 170));
  function gen(rng, g) {
    const cells = []; for (let i = 0; i < g * g; i++) cells.push(rng() < 0.4 ? null : { s: SHP[rng.int(SHP.length)], c: rng.int(4) });
    if (cells.filter(Boolean).length < 4) { cells[0] = { s: 'circle', c: 0 }; cells[2] = { s: 'square', c: 1 }; cells[g * g - 1] = { s: 'drop', c: 2 }; cells[4] = { s: 'diamond', c: 3 }; }
    return cells;
  }
  const key = (cells) => cells.map((c) => (c ? c.s + c.c : '-')).join('|');
  function mutate(rng, cells, k) {
    const o = cells.map((c) => (c ? { s: c.s, c: c.c } : null)); const idx = rng.shuffle(o.map((_, i) => i));
    for (let m = 0; m < k; m++) {
      const i = idx[m], c = o[i];
      if (!c) { o[i] = { s: SHP[rng.int(SHP.length)], c: rng.int(4) }; continue; }
      const r = rng(); if (r < 0.4) c.s = SHP[(SHP.indexOf(c.s) + 1 + rng.int(SHP.length - 1)) % SHP.length]; else if (r < 0.8) c.c = (c.c + 1 + rng.int(3)) % 4; else o[i] = null;
    }
    return o;
  }
  function svg(cells, g, size) {
    const cs = 120 / g;
    return '<svg viewBox="0 0 120 120" width="' + size + '" height="' + size + '" aria-hidden="true">' + cells.map((c, i) => (c ? '<g transform="translate(' + ((i % g) * cs + cs * 0.1) + ' ' + (Math.floor(i / g) * cs + cs * 0.1) + ') scale(' + (cs * 0.8 / 24) + ')">' + gx.shapeInner(c.s, gx.COLS[c.c], 'fill') + '</g>' : '')).join('') + '</svg>';
  }
  BS.games.picture = {
    title: 'Match the Picture', manualStart: true,
    rule: (d) => (d < 3 ? 'Find the picture that matches the top one.' : 'Remember the picture, then find it.'),
    limit: (d) => 3 * (6 + opts(d) * 1.4),
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, g = ctx.d < 6 ? 3 : 4, M = opts(ctx.d), K = 3, delay = showMs(ctx.d);
      const targetBox = h('div', { class: 'card', style: { width: '168px', height: '168px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '20px', flex: 'none' } });
      const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(' + (M === 4 ? 2 : 3) + ', 1fr)', gap: '12px', width: '100%', maxWidth: M === 4 ? '240px' : '348px', minHeight: '110px' } });
      const box = h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', width: '100%' } }, targetBox, grid);
      ctx.body.append(box);
      let k = 0, okEl = null, locked = true, startedTimer = false, phase = 'show';
      const next = () => {
        grid.replaceChildren(); locked = true; phase = 'show';
        const tgt = gen(rng, g), seen = new Set([key(tgt)]), list = [tgt], diff = Math.max(1, 3 - Math.floor(ctx.d / 3));
        let guard = 0; while (list.length < M && guard++ < 300) { const m = mutate(rng, tgt, diff + (guard > 60 ? 1 : 0)); const kk = key(m); if (!seen.has(kk)) { seen.add(kk); list.push(m); } }
        const order = rng.shuffle(list.map((_, i) => i));
        targetBox.innerHTML = svg(tgt, g, 136); BS.anim(targetBox, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 280);
        const build = () => {
          grid.replaceChildren();
          order.forEach((oi) => { const ok = oi === 0, b = h('button', { class: 'pc', 'data-ok': ok ? '1' : '0', 'aria-label': 'Picture option', html: svg(list[oi], g, 92), style: Object.assign({}, gx.tileCss, { aspectRatio: '1', height: 'auto', padding: '8px' }) }); gx.tap(bag, b, () => pick(b, ok)); if (ok) okEl = b; grid.append(b); });
          BS.anim(grid, [{ opacity: 0 }, { opacity: 1 }], 240); locked = false; phase = 'pick'; if (!startedTimer) { startedTimer = true; ctx.start(); }
        };
        if (delay) { ctx.setTitle('Remember it.'); bag.timeout(() => { targetBox.innerHTML = '<span class="fr" style="font-size:56px;color:var(--hair)">?</span>'; ctx.setTitle('Which one was it?'); build(); }, delay + 300); }
        else { ctx.setTitle('Find the match.'); bag.timeout(build, 350); }
      };
      const pick = (b, ok) => {
        if (locked) return;
        if (ok) { locked = true; ctx.right(b); k++; ctx.progress(k / K); b.style.borderColor = 'var(--ok)'; if (k >= K) bag.timeout(() => ctx.done(), 220); else bag.timeout(next, 360); }
        else { ctx.wrong(b); b.style.opacity = '.35'; b.style.pointerEvents = 'none'; }
      };
      next();
      return {
        destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; },
        async bot(o) { for (let i = 0; i < K; i++) { while (phase !== 'pick' || locked) await gx.wait(30); await gx.wait(o.speed || 0); gx.fire(okEl); while (k === i) await gx.wait(10); } },
      };
    },
  };
})();
