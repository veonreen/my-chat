/* Memory Grid: tiles light up together, then disappear; tap the same tiles. Two patterns per round, the second a tile longer. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const gsize = (d) => Math.min(6, 3 + Math.floor(d / 2.6));
  const kn = (d) => 3 + Math.floor(d * 0.7);
  BS.games.memory = {
    title: 'Memory Grid', manualStart: true,
    rule: () => 'Watch the tiles, then tap them again.',
    limit: (d) => 8 + (kn(d) * 1.6 + 2) + (kn(d) + 1) * 1.6 + 2,
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, g = gsize(ctx.d), N = g * g;
      let wrap = gx.gridBox(ctx.body, g, g > 4 ? 8 : 12), tiles = [], phase = 'watch', want = new Set(), got = new Set(), round = 0, bar = null;
      for (let i = 0; i < N; i++) { const b = h('button', { class: 'mgt', 'data-i': i, 'aria-label': 'Tile ' + (i + 1), style: Object.assign({}, gx.tileCss) }); gx.tap(bag, b, () => press(i)); wrap.append(b); tiles.push(b); }
      const setOn = (b, on) => { b.style.background = on ? 'var(--ink)' : 'var(--surface)'; };
      const next = () => {
        phase = 'watch'; got = new Set(); tiles.forEach((b) => { setOn(b, false); b.style.opacity = ''; });
        const k = Math.min(N - 2, kn(ctx.d) + round); want = new Set(rng.shuffle(Array.from({ length: N }, (_, i) => i)).slice(0, k));
        ctx.setTitle('Watch closely.');
        bag.timeout(() => { want.forEach((i) => setOn(tiles[i], true)); BS.audio.sfx('tap'); }, 450);
        bag.timeout(() => { tiles.forEach((b) => setOn(b, false)); phase = 'input'; ctx.setTitle('Now tap them.'); ctx.start(); }, 450 + Math.max(800, 1700 - ctx.d * 80) + k * 160);
      };
      const press = (i) => {
        if (phase !== 'input' || got.has(i)) return;
        if (want.has(i)) {
          got.add(i); setOn(tiles[i], true); ctx.right(tiles[i]); ctx.progress((round * 0.5) + (got.size / want.size) * 0.5);
          if (got.size === want.size) {
            phase = 'wait'; round++;
            if (round >= 2) bag.timeout(() => ctx.done(), 260); else bag.timeout(next, 600);
          }
        } else { ctx.wrong(tiles[i]); tiles[i].style.background = 'color-mix(in srgb, var(--err) 18%, var(--surface))'; bag.timeout(() => { if (!got.has(i)) tiles[i].style.background = 'var(--surface)'; }, 350); }
      };
      next();
      return {
        destroy() { bag.clear(); wrap.remove(); }, freeze() { phase = 'wait'; },
        async bot(o) { for (let r = 0; r < 2; r++) { while (phase !== 'input') await gx.wait(40); const list = [...want]; for (const i of list) { await gx.wait(o.speed || 0); gx.fire(tiles[i]); } while (phase === 'input' && got.size < want.size) await gx.wait(20); await gx.wait(30); } },
      };
    },
  };
})();
