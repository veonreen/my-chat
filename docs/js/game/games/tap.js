/* Tap in Sequence: numbers 1..N are scattered; tap them in order. From d >= 6 the numbers drift slowly. */
(function () {
  const BS = (window.BS = window.BS || {});
  const gx = BS.gx, h = BS.h;
  const count = (d) => Math.min(25, Math.round(6 + d * 2.0));
  BS.games.tap = {
    title: 'Tap in Sequence',
    rule: (d) => 'Tap the numbers in order, 1 to ' + count(d) + '.',
    limit: (d) => count(d) * (1.9 - Math.min(d, 9.9) * 0.1) + 4,
    mount(ctx) {
      const bag = gx.bag(), N = count(ctx.d), rng = ctx.rng;
      const board = h('div', { style: { position: 'relative', width: '100%', height: '100%', touchAction: 'manipulation' } });
      ctx.body.append(board);
      const { w, h: H } = gx.size(board);
      let r = Math.max(24, Math.min(36, Math.sqrt((w * H * 0.46) / N) / 2 - 4));
      const pts = [];
      for (let k = 0, tries = 0; k < N; tries++) {
        const x = r + 2 + rng() * (w - 2 * r - 4), y = r + 2 + rng() * (H - 2 * r - 4);
        if (pts.every((p) => Math.hypot(p.x - x, p.y - y) > 2 * r + 6) || tries > 4000) { pts.push({ x, y, vx: 0, vy: 0 }); k++; }
        if (tries > 4000) r = Math.max(22, r - 1);
      }
      const drift = ctx.d >= 6;
      const order = rng.shuffle(Array.from({ length: N }, (_, i) => i + 1));
      const tiles = pts.map((p, i) => {
        const n = order[i];
        const el = h('button', { class: 'tp', 'data-n': n, 'aria-label': String(n), style: { position: 'absolute', left: 0, top: 0, width: r * 2 + 'px', height: r * 2 + 'px', borderRadius: '50%', border: '1.5px solid var(--hair)', background: 'var(--surface)', boxShadow: 'var(--shadow-s)', fontFamily: 'var(--serif)', fontWeight: 600, fontSize: n > 19 || r < 28 ? '16px' : '22px', color: 'var(--ink)', transform: 'translate(' + (p.x - r) + 'px,' + (p.y - r) + 'px)' } }, String(n));
        if (drift) { const a = rng() * 6.28, sp = 8 + rng() * 10 + (ctx.d - 6) * 3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; }
        board.append(el); p.el = el; p.n = n; return p;
      });
      let next = 1;
      const hit = (p) => {
        if (p.n === next) {
          ctx.right(null); next++; ctx.progress((next - 1) / N);
          p.el.style.transition = 'opacity .25s, scale .3s'; p.el.style.opacity = '.18'; p.el.style.pointerEvents = 'none'; p.el.style.scale = '.8';
          BS.anim(p.el, [{ boxShadow: '0 0 0 0 rgba(28,30,58,.0)' }, { boxShadow: '0 0 0 8px rgba(28,30,58,.0)' }], 200);
          if (next > N) ctx.done();
        } else if (p.n > next) ctx.wrong(p.el);
      };
      tiles.forEach((p) => gx.tap(bag, p.el, () => hit(p)));
      if (drift) {
        let last = performance.now();
        bag.raf((now) => {
          const dt = Math.min(0.05, (now - last) / 1000); last = now;
          if (ctx.paused()) return;
          tiles.forEach((p) => {
            if (p.n < next) return;
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x < r || p.x > w - r) { p.vx *= -1; p.x = gx.clamp(p.x, r, w - r); }
            if (p.y < r || p.y > H - r) { p.vy *= -1; p.y = gx.clamp(p.y, r, H - r); }
            p.el.style.transform = 'translate(' + (p.x - r) + 'px,' + (p.y - r) + 'px)';
          });
        });
      }
      return {
        destroy() { bag.clear(); board.remove(); },
        freeze() { next = 1e9; },
        async bot(o) { for (let i = 1; i <= N; i++) { await gx.wait(o.speed || 0); const el = board.querySelector('[data-n="' + i + '"]'); gx.fire(el); } },
      };
    },
  };
})();
