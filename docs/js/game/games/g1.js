/* Games: odd character, number order, card pairs, true/false, colour button. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, A = BS.art;

  // ---------- 1. find the odd character ----------
  const EASY = [['7', '1'], ['8', '3'], ['Q', 'O'], ['B', '8']];
  const HARD = [['6', '8'], ['E', 'F'], ['M', 'N'], ['5', '6'], ['C', 'G'], ['P', 'R'], ['O', '0'], ['V', 'Y'], ['9', '8'], ['T', 'I']];
  BS.games.odd = {
    plan(rng, d, i) {
      const pool = d < 1.5 ? EASY : EASY.concat(HARD);
      const pair = d < 1.5 ? EASY[i % 4] : rng.pick(pool);
      const num = /\d/.test(pair[1]);
      return { say: 'Find and tap the ' + (num ? 'number' : 'letter') + ': ' + pair[1], limit: Math.max(8, 18 - d), pair };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), [base, odd] = ctx.spec.pair, at = ctx.rng.int(84);
      let locked = false;
      const g = gx.grid(ctx.body, 7, 12, 'g-white g-chars', (c, i) => { c.textContent = i === at ? odd : base; });
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked) return; locked = true;
        if (i === at) { c.classList.add('good'); ctx.right(null); ctx.done(); }
        else { g.cells[at].classList.add('good'); ctx.wrong(c, 'You tapped the wrong one'); }
      }));
      gx.wave(ctx, g);
      return { destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(30); gx.fire(g.cells[at]); } };
    },
  };

  // ---------- 2. number order (variants: odd numbers, months) ----------
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  BS.games.order = {
    plan(rng, d, i, n, variant) {
      const desc = i % 2 === 1;
      if (variant === 'months') return { say: desc ? 'Tap the months backwards, December first' : 'Tap the months in calendar order', limit: Math.max(20, 34 - d), variant, desc };
      const nums = Array.from({ length: 24 }, (_, k) => (variant === 'odd' ? k * 2 + 1 : k + 1));
      const lo = nums[0], hi = nums[23];
      return { say: 'Tap the numbers in ' + (desc ? 'descending' : 'ascending') + ' order. From ' + (desc ? hi + ' to ' + lo : lo + ' to ' + hi), limit: Math.max(30, 62 - d * 3), variant: variant || '', desc, nums };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec, months = s.variant === 'months';
      const values = months ? MONTHS.map((_, i) => i) : s.nums;
      const shown = ctx.rng.shuffle(values);
      const order = values.slice(); if (s.desc) order.reverse();
      let k = 0, locked = false;
      const g = gx.grid(ctx.body, months ? 2 : 4, 6, months ? 'g-months' : 'g-white g-nums', (c, i) => { c.textContent = months ? MONTHS[shown[i]] : shown[i]; c.dataset.n = shown[i]; if (months) c.classList.add('g-ob'); });
      const cellOf = (v) => g.cells[shown.indexOf(v)];
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked || c.classList.contains('blank')) return;
        if (shown[i] === order[k]) { c.classList.add('blank'); ctx.right(null); k++; ctx.progress(k / order.length); if (k >= order.length) { locked = true; ctx.done(); } }
        else { locked = true; c.classList.add('bad'); cellOf(order[k]).classList.add('good'); ctx.wrong(c, months ? 'You tapped the wrong month' : 'You tapped the wrong number'); }
      }));
      gx.wave(ctx, g);
      const ahead = (share) => { const n = gx.part(order.length, share); for (; k < n; k++) { cellOf(order[k]).classList.add('blank'); ctx.right(null, true); } ctx.progress(k / order.length); };
      return { ahead, destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { for (const v of order) { await gx.wait(2); gx.fire(cellOf(v)); } } };
    },
  };

  // ---------- 3. card pairs ----------
  BS.games.pairs = {
    manualStart: true,
    plan(rng, d, i) { return { say: 'Find all the cards that match', hint: 'Memorize the cards first', limit: Math.max(35, 60 - d * 2), look: Math.max(1800, (5200 - d * 300) * (i ? 0.65 : 1)), misses: d < 3 ? 3 : 2 }; },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec, rng = ctx.rng;
      const names = rng.shuffle(A.ICONS).slice(0, 10), deck = rng.shuffle(names.concat(names));
      let open = [], left = 20, miss = 0, phase = 'look';
      const g = gx.grid(ctx.body, 4, 5, 'g-pairs', (c, i) => { c.classList.add('g-card', 'up'); c.append(h('span', { class: 'g-face', html: A.sil(deck[i]) })); });
      const flip = (c, up) => { c.classList.toggle('up', up); if (!ctx.preview && !BS.autoBot) c.animate([{ transform: 'scaleX(.05)' }, { transform: 'scaleX(1)' }], { duration: 180, easing: 'ease-out' }); };
      gx.wave(ctx, g);
      const look = bag.after(s.look, () => { g.cells.forEach((c) => flip(c, false)); phase = 'play'; BS.audio.sfx('swoosh'); ctx.start(); });
      const ahead = (share) => {
        look(); g.cells.forEach((c) => c.classList.remove('up')); phase = 'play';
        const m = gx.part(names.length, share);
        names.slice(0, m).forEach((nm) => { [deck.indexOf(nm), deck.lastIndexOf(nm)].forEach((i) => g.cells[i].classList.add('up')); left -= 2; ctx.right(null, true); });
        ctx.progress(1 - left / 20);
      };
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (phase !== 'play' || c.classList.contains('up')) return;
        flip(c, true); BS.audio.sfx('tap'); open.push(i);
        if (open.length < 2) return;
        const [a, b] = open; open = [];
        if (deck[a] === deck[b]) { ctx.right(null); left -= 2; ctx.progress(1 - left / 20); if (!left) { phase = 'end'; ctx.done(1 - miss * 0.08); } return; }
        miss++;
        if (miss > s.misses) { phase = 'end'; ctx.wrong(c, 'Those cards did not match', 'Only ' + s.misses + ' misses are allowed'); return; }
        BS.audio.sfx('bad'); BS.audio.haptic(20); phase = 'wait';
        bag.after(650, () => { flip(g.cells[a], false); flip(g.cells[b], false); phase = 'play'; });
      }));
      return {
        ahead, destroy() { bag.clear(); g.el.remove(); }, freeze() { phase = 'end'; },
        async bot() { await gx.until(() => phase === 'play'); for (const nm of names) { for (const i of [deck.indexOf(nm), deck.lastIndexOf(nm)]) { gx.fire(g.cells[i]); await gx.wait(3); } } },
      };
    },
  };

  // ---------- 4. true or false ----------
  const SHAPES = ['circle', 'square', 'triangle'], COLS = ['blue', 'red', 'green', 'brown', 'purple', 'orange'];
  const shapeSvg = (s, c) => '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g fill="none" stroke="' + gx.C[c] + '" stroke-width="9.5" stroke-linejoin="round">' + (s === 'circle' ? '<circle cx="50" cy="50" r="40"/>' : s === 'square' ? '<rect x="13" y="13" width="74" height="74" rx="3"/>' : '<path d="M50 10 91 84H9Z"/>') + '</g></svg>';
  function statement(rng, d) {
    const shape = rng.pick(SHAPES), col = rng.pick(COLS);
    const truth = rng() < 0.5;
    const other = () => { let s, c; do { s = rng.pick(SHAPES); c = rng.pick(COLS); } while (s === shape && c === col); return [c, s]; };
    const nm = (c, s) => '<b>' + c.toUpperCase() + ' ' + s.toUpperCase() + '</b>';
    const kinds = d < 0.2 ? ['is', 'not'] : ['is', 'not', 'or', 'neither'];
    const kind = rng.pick(kinds), me = [col, shape], o = other(), o2 = other();
    let text;
    if (kind === 'is') text = 'It\u2019s a ' + nm(...(truth ? me : o));
    else if (kind === 'not') text = 'It\u2019s not a ' + nm(...(truth ? o : me));
    else if (kind === 'or') { const pair = truth ? (rng() < 0.5 ? [me, o] : [o, me]) : [o, o2]; text = 'It\u2019s a ' + nm(...pair[0]) + ' or a ' + nm(...pair[1]); }
    else { const pair = truth ? [o, o2] : rng() < 0.5 ? [me, o] : [o, me]; text = 'It\u2019s neither a ' + nm(...pair[0]) + ' nor a ' + nm(...pair[1]); }
    return { text, truth, shape, col };
  }
  BS.games.truefalse = {
    plan(rng, d) { const n = 6; return { say: 'Decide if each statement is true or not', limit: Math.max(18, 34 - d * 1.5), bg: 'bubbles', list: Array.from({ length: n }, () => statement(rng, d)) }; },
    mount(ctx) {
      const bag = gx.bag(ctx), L = ctx.spec.list;
      let i = 0, locked = false;
      const q = h('div', { class: 'g-q' });
      const no = h('button', { class: 'g-ob g-yn', 'data-answer': 'false', 'aria-label': 'Not true', html: A.glyph('x', 34) });
      const yes = h('button', { class: 'g-ob g-yn', 'data-answer': 'true', 'aria-label': 'True', html: A.glyph('check', 36) });
      const count = h('div', { class: 'g-count' });
      const box = h('div', { class: 'g-fill' }, q, h('div', { class: 'g-ynrow' }, no, yes), count);
      ctx.body.append(box);
      const show = (anim) => {
        const s = L[i];
        q.replaceChildren(h('div', { class: 'g-stmt', html: s.text }), h('div', { class: 'g-shape', html: shapeSvg(s.shape, s.col) }));
        count.textContent = (i + 1) + ' \\ ' + L.length;
        if (anim && !BS.autoBot) q.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      };
      const ans = (v, b) => {
        if (locked) return;
        if (v === L[i].truth) { ctx.right(null); i++; ctx.progress(i / L.length); if (i >= L.length) { locked = true; ctx.done(); } else show(true); }
        else { locked = true; ctx.wrong(q, 'You chose an incorrect answer!'); }
      };
      gx.tap(bag, no, () => ans(false, no)); gx.tap(bag, yes, () => ans(true, yes));
      bag.on(document, 'keydown', (e) => { if (e.key === 'ArrowRight') ans(true, yes); else if (e.key === 'ArrowLeft') ans(false, no); });
      show(false);
      const ahead = (share) => { const n = gx.part(L.length, share); for (; i < n; i++) ctx.right(null, true); ctx.progress(i / L.length); show(false); };
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { for (let k = i; k < L.length; k++) { gx.fire(L[k].truth ? yes : no); await gx.wait(8); } } };
    },
  };

  // ---------- 5. colour button (word and ink disagree) ----------
  BS.games.stroop = {
    plan(rng, d, i) {
      const n = 4;
      const list = Array.from({ length: n }, () => {
        const cols = rng.shuffle(gx.COLOR_NAMES).slice(0, 4);
        const target = cols[0], ink = cols[1], btns = rng.shuffle([cols[0], cols[1], cols[2]]);
        const not = (i > 0 || d > 2) && rng() < 0.45;
        return { target, ink, btns, not };
      });
      return { say: 'Choose the correct answer!', limit: Math.max(10, 20 - d), list };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), L = ctx.spec.list;
      let i = 0, locked = false, btns = [];
      const q = h('div', { class: 'g-q g-mid' }), row = h('div', { class: 'g-colrow' });
      const box = h('div', { class: 'g-fill' }, q, row);
      ctx.body.append(box);
      const good = (c) => (L[i].not ? c !== L[i].target : c === L[i].target);
      const show = (anim) => {
        const s = L[i];
        q.replaceChildren(h('div', { class: 'g-stmt big', html: (s.not ? 'Don\u2019t tap' : 'Tap') + ' the <b style="color:' + gx.C[s.ink] + '">' + s.target.toUpperCase() + '</b> button' }));
        row.replaceChildren(); btns = s.btns.map((c) => { const b = h('button', { class: 'g-colbtn', 'data-c': c, 'data-cb': c, 'aria-label': c + ' button', style: { background: gx.C[c] } }); b.addEventListener('pointerdown', (e) => { e.preventDefault(); pick(c, b); }); row.append(b); return b; });
        if (anim && !BS.autoBot) q.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      };
      const pick = (c, b) => {
        if (locked) return;
        if (good(c)) { ctx.right(null); i++; ctx.progress(i / L.length); if (i >= L.length) { locked = true; ctx.done(); } else show(true); }
        else { locked = true; ctx.wrong(b, 'You chose an incorrect answer!'); }
      };
      show(false);
      const ahead = (share) => { const n = gx.part(L.length, share); for (; i < n; i++) ctx.right(null, true); ctx.progress(i / L.length); show(false); };
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { for (let k = i; k < L.length; k++) { gx.fire(btns.find((b) => good(b.dataset.c))); await gx.wait(8); } } };
    },
  };
})();
