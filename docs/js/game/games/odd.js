/* Odd One Out: a grid of near-identical rings; one is different (shade, size, or the turn of the gap). Several grids per round. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const grids = (d) => (d < 4 ? 3 : d < 8 ? 4 : 5);
  const size = (d, i) => Math.min(6, 3 + Math.floor(d / 2.6) + (i >= 2 ? 1 : 0));
  const ring = (rot, op, scale) => '<svg viewBox="0 0 40 40" width="100%" height="100%" style="transform:scale(' + scale + ') rotate(' + rot + 'deg);opacity:' + op + '" aria-hidden="true"><circle cx="20" cy="20" r="11" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-dasharray="56 13.1" transform="rotate(-20 20 20)"/></svg>';
  BS.games.odd = {
    title: 'Odd One Out',
    rule: () => 'Tap the one that is different.',
    limit: (d) => grids(d) * (3.2 + size(d, 1) * 0.9),
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, K = grids(ctx.d); let k = 0, wrap = null, oddEl = null, locked = false;
      const build = () => {
        if (wrap) wrap.remove();
        const g = size(ctx.d, k), N = g * g, odd = rng.int(N), gap = g > 4 ? 8 : 12;
        const types = ctx.d < 1 ? ['shade', 'size'] : ctx.d < 4 ? ['rot', 'shade', 'size'] : ['rot', 'shade', 'size', 'rot'];
        const type = types[rng.int(types.length)], base = rng.int(4) * 90;
        const dRot = Math.max(26, 110 - ctx.d * 8), dOp = Math.max(0.16, 0.5 - ctx.d * 0.04), dSc = Math.max(0.12, 0.34 - ctx.d * 0.025), sgn = rng() < 0.5 ? 1 : -1;
        wrap = gx.gridBox(ctx.body, g, gap);
        for (let i = 0; i < N; i++) {
          const isOdd = i === odd;
          const rot = base + (isOdd && type === 'rot' ? sgn * dRot : 0), op = isOdd && type === 'shade' ? 0.95 - dOp : 0.95, sc = isOdd && type === 'size' ? 1 - dSc : 1;
          const b = h('button', Object.assign({ class: 'od', 'data-odd': isOdd ? '1' : '0', 'aria-label': 'Item ' + (i + 1), html: ring(rot, op, sc), style: Object.assign({ padding: '14%' }, gx.tileCss) }));
          gx.tap(bag, b, () => pick(b, isOdd));
          if (isOdd) oddEl = b; wrap.append(b);
        }
        BS.anim(wrap, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], 300);
      };
      const pick = (b, isOdd) => {
        if (locked) return;
        if (isOdd) { locked = true; ctx.right(b); k++; ctx.progress(k / K); b.style.background = 'var(--hair)'; if (k >= K) { ctx.done(); } else setTimeout(() => { locked = false; build(); }, 260); }
        else ctx.wrong(b);
      };
      build();
      return { destroy() { bag.clear(); if (wrap) wrap.remove(); }, freeze() { locked = true; }, async bot(o) { for (let i = 0; i < K; i++) { await gx.wait(Math.max(o.speed || 0, 300)); gx.fire(oddEl); } } };
    },
  };
})();
