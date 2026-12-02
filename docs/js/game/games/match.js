/* Match the Items: pair each item on the left with its partner on the right (dots <-> numeral, shape <-> shadow, sum <-> answer). */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const pairsN = (d) => Math.min(7, 3 + Math.floor(d * 0.45));
  function dots(n, rng) {
    const slots = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, n);
    return '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">' + slots.map((s) => '<circle cx="' + (9 + (s % 3) * 15) + '" cy="' + (9 + Math.floor(s / 3) * 15) + '" r="4.4" fill="var(--ink)"/>').join('') + '</svg>';
  }
  BS.games.match = {
    title: 'Match the Items',
    rule: (d) => (d < 3 ? 'Pair each item with its partner.' : 'Pair each item with its partner. One on the right has none.'),
    limit: (d) => pairsN(d) * 3.8 + 8,
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, P = pairsN(ctx.d), d = ctx.d;
      const types = d < 3 ? ['count', 'shadow'] : ['count', 'shadow', 'sum'];
      const type = types[rng.int(types.length)];
      let L = [], R = [];                                   // {key, html, el}
      if (type === 'count') {
        const nums = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, P + (d >= 3 ? 1 : 0));
        nums.forEach((n, i) => { if (i < P) L.push({ key: 'k' + n, html: dots(n, rng) }); R.push({ key: 'k' + n, html: '<span class="fr" style="font-size:22px">' + n + '</span>', decoy: i >= P }); });
      } else if (type === 'shadow') {
        const sh = rng.shuffle(gx.SHAPES).slice(0, P + (d >= 3 ? 1 : 0));
        sh.forEach((s, i) => { const col = gx.COLS[i % gx.COLS.length]; if (i < P) L.push({ key: s, html: gx.shape(s, col, 40, 'fill') }); R.push({ key: s, html: gx.shape(s, 'var(--ink)', 40, 'shadow'), decoy: i >= P }); });
      } else {
        const used = new Set(), top = 6 + Math.floor(d * 2.4); let guard = 0;
        const all = [];
        while (all.length < P + 1 && guard++ < 200) { const a = 2 + rng.int(top), b = 2 + rng.int(top), r = a + b; if (used.has(r)) continue; used.add(r); all.push({ a, b, r }); }
        all.forEach((p, i) => { if (i < P) L.push({ key: 's' + p.r, html: '<span class="fr num" style="font-size:22px">' + p.a + ' + ' + p.b + '</span>' }); R.push({ key: 's' + p.r, html: '<span class="fr num" style="font-size:22px">' + p.r + '</span>', decoy: i >= P }); });
      }
      L = L.slice(0, P); R = rng.shuffle(R);
      const rows = Math.max(L.length, R.length), H = gx.size(ctx.body).h, th = Math.max(44, Math.min(68, Math.floor((H - (rows - 1) * 10) / rows)));
      const col = () => h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, justifyContent: 'center' } });
      const cl = col(), cr = col(), wrap = h('div', { style: { display: 'flex', gap: '24px', width: '100%', maxWidth: '420px', margin: '0 auto' } }, cl, cr);
      ctx.body.append(wrap);
      let sel = null, matched = 0;
      const mk = (it, side) => {
        const b = h('button', { class: 'mitem', 'data-side': side, 'data-key': it.key, html: it.html, style: Object.assign({}, gx.tileCss, { height: th + 'px', width: '100%' }) });
        it.el = b; (side === 'l' ? cl : cr).append(b);
        gx.tap(bag, b, () => (side === 'l' ? pickL(it) : pickR(it)));
      };
      L.forEach((it) => mk(it, 'l')); R.forEach((it) => mk(it, 'r'));
      const setSel = (it) => { if (sel) { sel.el.style.borderColor = 'var(--hair)'; sel.el.style.transform = ''; } sel = it; if (it) { it.el.style.borderColor = 'var(--ink)'; it.el.style.transform = 'scale(1.04)'; BS.audio.sfx('tap'); } };
      const pickL = (it) => { if (it.done) return; setSel(sel === it ? null : it); };
      const pickR = (it) => {
        if (it.done) return;
        if (!sel) { BS.anim(cl, [{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], 220); return; }
        if (sel.key === it.key && !it.decoy) {
          const a = sel; setSel(null); a.done = it.done = true; matched++; ctx.right(it.el); ctx.progress(matched / P);
          [a.el, it.el].forEach((e) => { e.style.opacity = '.32'; e.style.pointerEvents = 'none'; e.style.borderColor = 'var(--ok)'; });
          if (matched >= P) ctx.done();
        } else { ctx.wrong(it.el); setSel(null); }
      };
      return {
        destroy() { bag.clear(); wrap.remove(); }, freeze() { L.concat(R).forEach((i) => { i.done = true; }); },
        async bot(o) { for (const it of L) { await gx.wait(o.speed || 0); gx.fire(it.el); const r = R.find((x) => x.key === it.key && !x.decoy); gx.fire(r.el); await gx.wait(10); } },
      };
    },
  };
})();
