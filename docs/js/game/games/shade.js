/* Colour Shade: tiles of one colour; one is a slightly different shade. The gap shrinks as levels rise. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const grids = (d) => (d < 4 ? 4 : d < 8 ? 5 : 6);
  const side = (d, i) => Math.min(6, 2 + Math.floor(d / 1.7) + (i >= 2 ? 1 : 0));
  BS.games.shade = {
    title: 'Colour Shade',
    rule: () => 'Tap the tile with a different shade.',
    limit: (d) => grids(d) * (3 + side(d, 1) * 0.8),
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, K = grids(ctx.d); let k = 0, wrap = null, oddEl = null, locked = false;
      const HUES = [12, 28, 152, 196, 222, 262, 330];
      const build = () => {
        if (wrap) wrap.remove();
        const g = side(ctx.d, k), N = g * g, odd = rng.int(N), hue = HUES[rng.int(HUES.length)], sat = 26 + rng.int(16), L = 50 + rng.int(12);
        const gap = Math.max(2.4, 15 - ctx.d * 1.25) * (rng() < 0.5 ? 1 : -1);
        wrap = gx.gridBox(ctx.body, g, g > 4 ? 8 : 10);
        for (let i = 0; i < N; i++) {
          const isOdd = i === odd, l = L + (isOdd ? gap : 0);
          const b = h('button', { class: 'sh', 'data-odd': isOdd ? '1' : '0', 'aria-label': 'Tile ' + (i + 1), style: { border: 0, borderRadius: g > 4 ? '12px' : '16px', background: 'hsl(' + hue + ' ' + sat + '% ' + l + '%)', transition: 'transform .26s var(--spring), opacity .2s', padding: 0, boxShadow: 'inset 0 0 0 1px rgba(28,30,58,.06)' } });
          gx.tap(bag, b, () => pick(b, isOdd)); if (isOdd) oddEl = b; wrap.append(b);
        }
        BS.anim(wrap, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], 300);
      };
      const pick = (b, isOdd) => {
        if (locked) return;
        if (isOdd) { locked = true; ctx.right(b); k++; ctx.progress(k / K); b.style.transform = 'scale(.9)'; if (k >= K) ctx.done(); else bag.timeout(() => { locked = false; build(); }, 260); }
        else ctx.wrong(b);
      };
      build();
      return { destroy() { bag.clear(); if (wrap) wrap.remove(); }, freeze() { locked = true; }, async bot(o) { for (let i = 0; i < K; i++) { await gx.wait(Math.max(o.speed || 0, 300)); gx.fire(oddEl); } } };
    },
  };
})();
