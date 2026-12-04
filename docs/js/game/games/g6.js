/* Games: size hunt, count the buzz, heaviest fruit, shape swipe. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, A = BS.art;

  // ---------- 35. biggest / smallest ----------
  BS.games.triangles = {
    plan(rng, d, i, n, variant) {
      const big = i % 2 === 0, sq = variant === 'square';
      const gap = Math.max(5, 14 - d - i);
      return { say: 'Find and tap the ' + (big ? 'biggest ' : 'smallest ') + (sq ? 'square' : 'triangle'), limit: Math.max(8, 18 - d), big, sq, at: rng.int(84), sizes: Array.from({ length: 84 }, () => 34 + rng.int(22)), gap };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let locked = false;
      const size = (i) => (i === s.at ? (s.big ? 55 + s.gap : 34 - s.gap) : s.sizes[i]);
      const g = gx.grid(ctx.body, 7, 12, 'g-white g-tris', (c, i) => { const z = size(i); c.append(h('i', { class: s.sq ? 'sq' : 'tri', style: { width: z + '%' } })); });
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked) return; locked = true;
        if (i === s.at) { c.classList.add('good'); ctx.right(null); ctx.done(); }
        else { g.cells[s.at].classList.add('good'); ctx.wrong(c, 'You tapped the wrong one'); }
      }));
      gx.wave(ctx, g);
      return { destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(20); gx.fire(g.cells[s.at]); } };
    },
  };

  // ---------- count the vibrations (sound + screen pulse too, for devices without a motor) ----------
  BS.games.vibe = {
    manualStart: true,
    plan(rng, d, i) { const n = 3 + rng.int(3 + i) + Math.min(3, Math.floor(d / 3)); return { say: 'Feel the vibration and count it', hint: 'Hold your phone in your hand', limit: 11, n, gaps: Array.from({ length: n }, () => Math.max(260, 620 - d * 35 - i * 60) + rng.int(260)) }; },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let phase = 'feel', pad = null;
      const title = h('div', { class: 'g-vtitle' }, 'Feel the vibration and count it');
      const pulse = h('i', { class: 'g-pulse' });
      const box = h('div', { class: 'g-fill g-vibe' }, title, pulse);
      ctx.body.append(box);
      const ask = () => {
        phase = 'ask'; pulse.remove();
        const wrap = h('div', { class: 'g-askpad' }); box.append(wrap);
        pad = gx.keypad(bag, wrap, { empty: 'How many?', onOk(v) {
          if (phase !== 'ask') return; phase = 'end';
          if (v === s.n) { ctx.right(null); ctx.done(); } else ctx.wrong(wrap, 'It buzzed ' + s.n + ' times');
        } });
        ctx.start();
      };
      const buzz = (k) => {
        if (k >= s.n) { bag.after(500, ask); return; }
        try { if (navigator.vibrate && !BS.autoBot) navigator.vibrate(130); } catch (e) { /* no motor */ }
        BS.audio.note(86, 130, 'square', 0.05);
        if (!BS.autoBot) pulse.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 220 });
        bag.after(s.gaps[k], () => buzz(k + 1));
      };
      let intro = null;
      if (ctx.preview) { pulse.remove(); const wrap = h('div', { class: 'g-askpad' }); box.append(wrap); gx.keypad(bag, wrap, { empty: 'How many?' }); }
      else intro = bag.after(800, () => buzz(0));
      return { ahead() { if (intro) intro(); ask(); }, destroy() { bag.clear(); box.remove(); }, freeze() { phase = 'end'; }, async bot() { await gx.until(() => phase === 'ask'); await pad.type(s.n); } };
    },
  };

  // ---------- heaviest / lightest fruit on balance scales ----------
  BS.games.fruit = {
    plan(rng, d, i) {
      const fr = rng.shuffle(A.FRUITS).slice(0, 3);                    // fr[0] heaviest ... fr[2] lightest
      const pairs = rng.shuffle([[0, 1], [1, 2], [0, 2]]).slice(0, i === 0 && d < 4 ? 3 : 2);
      if (pairs.length === 2 && !(pairs.some((p) => p[0] === 0 && p[1] === 1) && pairs.some((p) => p[0] === 1 && p[1] === 2))) { pairs.length = 0; pairs.push(...rng.shuffle([[0, 1], [1, 2]])); }
      const light = i === 2 || (i === 1 && rng() < 0.5);
      return { say: 'Which fruit weighs the ' + (light ? 'lightest' : 'heaviest') + '?', limit: Math.max(12, 24 - d), fr, pairs: pairs.map((p) => (rng() < 0.5 ? p : [p[1], p[0]])), light, opts: rng.shuffle(fr) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec, ans = s.fr[s.light ? 2 : 0];
      let locked = false;
      const scale = ([a, b]) => {
        const left = a < b;                                             // smaller index = heavier
        return h('div', { class: 'g-scale ' + (left ? 'l' : 'r') }, h('div', { class: 'g-beam' }, h('span', { html: A.fruit(s.fr[a], '100%') }), h('span', { html: A.fruit(s.fr[b], '100%') })), h('i', { class: 'g-stand' }));
      };
      const box = h('div', { class: 'g-fill g-fruit' }, h('div', { class: 'g-fq' }, s.say), h('div', { class: 'g-scales' }, s.pairs.map(scale)));
      const btns = s.opts.map((f) => h('button', { class: 'g-fbtn', 'data-v': f, 'aria-label': f, html: A.fruit(f, 56) }));
      box.append(h('div', { class: 'g-frow' }, btns));
      ctx.body.append(box);
      btns.forEach((b) => gx.tap(bag, b, () => {
        if (locked) return; locked = true;
        if (b.dataset.v === ans) { b.classList.add('good'); ctx.right(b); ctx.done(); }
        else { btns.find((x) => x.dataset.v === ans).classList.add('good'); ctx.wrong(b, 'That was not the ' + (s.light ? 'lightest' : 'heaviest') + ' fruit'); }
      }));
      return { destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(20); gx.fire(btns.find((b) => b.dataset.v === ans)); } };
    },
  };

  // ---------- swipe each card to the side that shows its shape ----------
  const SH = {
    up: '<path d="M50 14 90 84H10Z"/>', down: '<path d="M50 86 10 16h80Z"/>', left: '<path d="M14 50 84 10v80Z"/>', right: '<path d="M86 50 16 90V10Z"/>',
    square: '<rect x="18" y="18" width="64" height="64"/>', circle: '<circle cx="50" cy="50" r="36"/>', diamond: '<path d="M50 8 90 50 50 92 10 50Z"/>', star: '<path d="M50 8 61.8 36 92 38.6 69 58.4 76 88 50 72.2 24 88 31 58.4 8 38.6 38.2 36Z"/>',
  };
  const shp = (n) => '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" fill="#222">' + SH[n] + '</svg>';
  BS.games.swipeshape = {
    plan(rng, d, i) {
      const per = i >= 2 || d > 5 ? 2 : 1;
      const set = i === 0 ? rng.shuffle(['up', 'down']) : rng.shuffle(i === 1 ? ['left', 'right'] : Object.keys(SH)).slice(0, per * 2);
      const L = set.slice(0, per), R = set.slice(per, per * 2);
      const n = Math.min(18, 8 + i * 2 + Math.floor(d / 2));
      return { say: 'Swipe each card to the side where its shape is shown', limit: 6 + n * 1.5, L, R, list: Array.from({ length: n }, () => rng.pick(L.concat(R))) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let k = 0, locked = false;
      const side = (arr, cls) => h('div', { class: 'g-legend ' + cls }, h('b', { html: A.glyph(cls === 'l' ? 'left' : 'right', 24) }), arr.map((x) => h('span', { html: shp(x) })));
      const stack = h('div', { class: 'g-stack' });
      const bl = h('button', { class: 'g-ob g-arrow', 'data-dir': '-1', 'aria-label': 'Left', html: A.glyph('left', 26) }), br = h('button', { class: 'g-ob g-arrow', 'data-dir': '1', 'aria-label': 'Right', html: A.glyph('right', 26) });
      const box = h('div', { class: 'g-fill g-swipe' }, side(s.L, 'l'), side(s.R, 'r'), stack, h('div', { class: 'g-arrows' }, bl, br));
      ctx.body.append(box);
      let top = null;
      const card = () => {
        stack.replaceChildren();
        for (let j = Math.min(s.list.length - 1, k + 2); j >= k; j--) { const c = h('div', { class: 'g-scard', style: { transform: 'translateY(' + (j - k) * 9 + 'px) rotate(' + (j - k) * 3.5 + 'deg)' }, html: shp(s.list[j]) }); stack.append(c); if (j === k) top = c; }
        if (top) gx.swipe(bag, top, swipe, (dx) => { top.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 14 + 'deg)'; });
      };
      const swipe = (dir) => {
        if (locked || k >= s.list.length) return;
        const good = (dir < 0 ? s.L : s.R).includes(s.list[k]);
        if (!good) { locked = true; ctx.wrong(top, 'That card went to the wrong side'); return; }
        const gone = top.cloneNode(true); stack.append(gone);
        if (!BS.autoBot) gone.animate([{ transform: gone.style.transform || 'none', opacity: 1 }, { transform: 'translateX(' + dir * 260 + 'px) rotate(' + dir * 22 + 'deg)', opacity: 0 }], { duration: 240, fill: 'forwards' });
        BS.audio.sfx('swoosh'); ctx.right(null, true); k++; ctx.progress(k / s.list.length);
        card(); stack.append(gone); bag.after(BS.autoBot ? 1 : 240, () => gone.remove());
        if (k >= s.list.length) { locked = true; ctx.done(); }
      };
      gx.tap(bag, bl, () => swipe(-1)); gx.tap(bag, br, () => swipe(1));
      bag.on(document, 'keydown', (e) => { if (e.key === 'ArrowLeft') swipe(-1); else if (e.key === 'ArrowRight') swipe(1); });
      card();
      const ahead = (share) => { const n = gx.part(s.list.length, share); for (; k < n; k++) ctx.right(null, true); ctx.progress(k / s.list.length); card(); };
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { while (!locked && k < s.list.length) { gx.fire(s.L.includes(s.list[k]) ? bl : br); await gx.wait(8); } } };
    },
  };
})();
