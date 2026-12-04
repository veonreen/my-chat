/* Games: count up, fastest wheel, all black, slide puzzle, longest line. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, A = BS.art;

  // ---------- 23. count circles / letters / stripes ----------
  BS.games.countdots = {
    plan(rng, d, i, n, variant) {
      if (variant === 'stripes') {
        const total = 13 + i * 2, list = Array.from({ length: total }, () => (rng() < 0.55 ? 'orange' : 'black'));
        return { say: 'Count the orange stripes', limit: 22, kind: 'stripes', list, ans: list.filter((x) => x === 'orange').length };
      }
      if (i >= 2 || d > 6) {
        const [a, b] = rng.pick([['V', 'U'], ['P', 'R'], ['E', 'F'], ['M', 'N'], ['O', 'Q']]);
        const k = 8 + rng.int(8), at = new Set(rng.shuffle(Array.from({ length: 40 }, (_, x) => x)).slice(0, k));
        return { say: 'Count the ' + a + ' letters', limit: 24, kind: 'letters', list: Array.from({ length: 40 }, (_, x) => (at.has(x) ? a : b)), ans: k };
      }
      const cols = rng.shuffle(['indigo', 'pink', 'brown']), want = cols[0], k = 7 + i * 3 + rng.int(6);
      const at = new Set(rng.shuffle(Array.from({ length: 40 }, (_, x) => x)).slice(0, k));
      const names = { indigo: 'blue', pink: 'pink', brown: 'brown' };
      return { say: 'Count the ' + names[want] + ' circles', limit: 24, kind: 'circles', list: Array.from({ length: 40 }, (_, x) => (at.has(x) ? want : cols[1 + rng.int(2)])), ans: k };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let locked = false;
      const box = h('div', { class: 'g-fill g-countbox' });
      ctx.body.append(box);
      if (s.kind === 'stripes') box.append(h('div', { class: 'g-stripes' }, s.list.map((c) => h('i', { style: { background: gx.C[c === 'orange' ? 'deep' : 'black'] } }))));
      else gx.grid(box, 5, 8, 'g-dots ' + s.kind, (c, i) => { if (s.kind === 'letters') c.textContent = s.list[i]; else { c.style.background = gx.C[s.list[i]]; c.dataset.cb = s.list[i]; } c.tabIndex = -1; });
      const st = gx.stepper(bag, box, (v) => {
        if (locked) return; locked = true;
        if (v === s.ans) { ctx.right(null); ctx.done(); } else ctx.wrong(st.ok, 'There were ' + s.ans + ', not ' + v);
      });
      return { ahead(share) { st.set(gx.part(s.ans, share)); }, destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { await st.answer(s.ans); } };
    },
  };

  // ---------- 24. which wheel spins fastest ----------
  BS.games.wheels = {
    plan(rng, d, i) {
      const base = 150 + rng.int(50), ratio = Math.max(1.22, 1.95 - i * 0.1 - d * 0.07), fast = rng.int(9);
      return { say: 'Tap the wheel that is spinning the fastest', limit: Math.max(8, 14 - d * 0.6), fast, speeds: Array.from({ length: 9 }, (_, k) => (k === fast ? base * ratio : base * (0.94 + rng() * 0.08))), phase: Array.from({ length: 9 }, () => rng.int(360)) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let locked = false;
      const g = gx.grid(ctx.body, 3, 3, 'g-wheels', (c, i) => { c.append(h('span', { class: 'g-wheel', html: A.wheel(), style: { transform: 'rotate(' + s.phase[i] + 'deg)' } })); });
      const ang = s.phase.slice();
      if (!ctx.preview) bag.raf((dt) => { if (locked) return; g.cells.forEach((c, i) => { ang[i] = (ang[i] + s.speeds[i] * dt / 1000) % 360; c.firstChild.style.transform = 'rotate(' + ang[i] + 'deg)'; }); });
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked) return; locked = true;
        if (i === s.fast) { c.firstChild.innerHTML = A.wheel('#FF5722'); ctx.right(c); ctx.done(); }
        else { g.cells[s.fast].firstChild.innerHTML = A.wheel('#FF5722'); ctx.wrong(c, 'You tapped the wrong wheel'); }
      }));
      gx.wave(ctx, g);
      return { destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(30); gx.fire(g.cells[s.fast]); } };
    },
  };

  // ---------- 26. make every circle black ----------
  const CYC = ['green', 'orange', 'black'];
  BS.games.allblack = {
    plan(rng, d, i) {
      const k = Math.min(34, 9 + i * 7 + Math.floor(d)), at = new Set(rng.shuffle(Array.from({ length: 40 }, (_, x) => x)).slice(0, k));
      const start = Array.from({ length: 40 }, (_, x) => (at.has(x) ? rng.int(2) : 2));
      const taps = start.reduce((a, c) => a + (2 - c), 0);
      return { say: 'Make all the circles BLACK', hint: 'Each tap changes the color', limit: 10 + taps * 0.8, start };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), state = ctx.spec.start.slice(), total = state.filter((c) => c !== 2).length;
      let locked = false;
      const g = gx.grid(ctx.body, 5, 8, 'g-dots tap', null);
      const paint = (i) => { const c = CYC[state[i]]; g.cells[i].style.background = c === 'orange' ? '#F9A825' : c === 'green' ? '#43A047' : '#111'; g.cells[i].dataset.cb = c; };
      state.forEach((_, i) => paint(i)); gx.wave(ctx, g);
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked) return;
        state[i] = (state[i] + 1) % 3; paint(i); BS.audio.sfx('dot', state[i] * 2); BS.audio.haptic(5);
        const bad = state.filter((x) => x !== 2).length; ctx.progress(1 - bad / total);
        if (!bad) { locked = true; ctx.right(null); ctx.done(); }
      }));
      const ahead = (share) => { let n = gx.part(total, share); for (let i = 0; i < 40 && n > 0; i++) if (state[i] !== 2) { state[i] = 2; paint(i); n--; } ctx.progress(1 - state.filter((x) => x !== 2).length / total); };
      return { ahead, destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { for (let i = 0; i < 40; i++) while (!locked && state[i] !== 2) { gx.fire(g.cells[i]); await gx.wait(2); } } };
    },
  };

  // ---------- 28. sliding puzzle ----------
  const nb = (i) => { const x = i % 3, y = Math.floor(i / 3), o = []; if (x > 0) o.push(i - 1); if (x < 2) o.push(i + 1); if (y > 0) o.push(i - 3); if (y < 2) o.push(i + 3); return o; };
  const PIC = () => '<svg viewBox="0 0 300 300" width="300%" height="300%" aria-hidden="true"><circle cx="150" cy="150" r="146" fill="#222"/><circle cx="150" cy="150" r="104" fill="#F4F4F4"/><svg x="55" y="55" width="190" height="190" viewBox="0 0 100 100">' + A.mascot('100').replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</svg></svg>';
  BS.games.slide = {
    plan(rng, d, i) {
      const m = Math.min(40, 7 + i * 3 + Math.floor(d * 2.5));
      const board = [0, 1, 2, 3, 4, 5, 6, 7, 8]; let blank = 8, prev = -1; const moves = [];
      for (let k = 0; k < m; k++) { const opts = nb(blank).filter((x) => x !== prev); const to = rng.pick(opts); [board[blank], board[to]] = [board[to], board[blank]]; moves.push(blank); prev = blank; blank = to; }
      const pic = i % 2 === 1;
      return { say: pic ? 'Slide the pieces to rebuild the picture, empty square last' : 'Order the numbers from 1 to 8, with the empty square last', limit: 50 + m * 4, board, moves, pic };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec, board = s.board.slice();
      let locked = false;
      const piece = (v) => (s.pic ? h('span', { class: 'g-piece', html: PIC(), style: {} }) : h('span', { class: 'g-num' }, String(v + 1)));
      const shift = (el, v) => { if (s.pic) { const svg = el.querySelector('svg'); svg.style.transform = 'translate(' + -(v % 3) * 33.3333 + '%,' + -Math.floor(v / 3) * 33.3333 + '%)'; } };
      const goal = h('div', { class: 'g-goal' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map((v) => { const c = h('div', { class: 'g-tile' + (v === 8 ? ' empty' : '') }); if (v < 8) { const p = piece(v); c.append(p); shift(p, v); } return c; }));
      const tiles = [];
      const field = h('div', { class: 'g-slide' });
      for (let v = 0; v < 8; v++) { const t = h('button', { class: 'g-tile', 'data-v': v, 'aria-label': 'Piece ' + (v + 1) }); const p = piece(v); t.append(p); shift(p, v); field.append(t); tiles.push(t); }
      const box = h('div', { class: 'g-fill g-slidewrap' }, goal, field);
      ctx.body.append(box);
      const place = () => tiles.forEach((t, v) => { const at = board.indexOf(v); t.style.left = (at % 3) * 33.3333 + '%'; t.style.top = Math.floor(at / 3) * 33.3333 + '%'; });
      place();
      const move = (v) => {
        if (locked) return;
        const at = board.indexOf(v), blank = board.indexOf(8);
        if (!nb(blank).includes(at)) return;
        [board[blank], board[at]] = [board[at], board[blank]]; place(); BS.audio.sfx('tap'); BS.audio.haptic(5);
        const okN = board.filter((x, i) => x === i).length; ctx.progress(okN / 9);
        if (okN === 9) { locked = true; ctx.right(null); ctx.done(); }
      };
      tiles.forEach((t, v) => gx.tap(bag, t, () => move(v)));
      let left = s.moves.length;                    // solving = undoing the shuffle, last move first
      const ahead = (share) => {
        for (let n = Math.floor(s.moves.length * share * 0.8); n > 0 && left > 0; n--) {
          const next = board.slice(), blank = next.indexOf(8), from = s.moves[left - 1];
          [next[blank], next[from]] = [next[from], next[blank]];
          if (next.every((x, i) => x === i)) break;
          board.splice(0, 9, ...next); left--;
        }
        place(); ctx.progress(board.filter((x, i) => x === i).length / 9);
      };
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { for (let k = left - 1; k >= 0 && !locked; k--) { gx.fire(tiles[board[s.moves[k]]]); await gx.wait(5); } } };
    },
  };

  // ---------- 31. which line is the longest ----------
  const len = (p) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  const LC = { black: '#1b1b1b', green: '#43A047', red: '#E53935' };
  BS.games.lines = {
    plan(rng, d, i) {
      const ratio = Math.max(1.12, 1.45 - d * 0.025 - i * 0.04);
      const mk = () => { const p = [[10 + rng() * 80, 10 + rng() * 120]]; const n = 3 + rng.int(2); for (let k = 0; k < n; k++) p.push([6 + rng() * 88, 6 + rng() * 128]); return p; };
      const scale = (p, want) => { const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length, f = want / len(p); return p.map((q) => [cx + (q[0] - cx) * f, cy + (q[1] - cy) * f]); };
      const fit = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); const dx = Math.max(0, 4 - Math.min(...xs)) - Math.max(0, Math.max(...xs) - 96), dy = Math.max(0, 4 - Math.min(...ys)) - Math.max(0, Math.max(...ys) - 136); return p.map((q) => [q[0] + dx, q[1] + dy]); };
      const names = rng.shuffle(['black', 'green', 'red']), L = 230;
      const lines = names.map((c, k) => ({ c, p: fit(scale(mk(), k === 0 ? L : L / ratio * (0.9 + rng() * 0.1))) }));
      return { say: 'Which line is the longest?', limit: Math.max(8, 15 - d * 0.6), lines: rng.shuffle(lines), ans: names[0] };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let locked = false;
      const dash = { black: '', green: '5 2', red: '1.5 2.5' };
      const draw = h('div', { class: 'g-lines', html: '<svg viewBox="-2 -2 104 144" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + s.lines.map((l) => '<polyline points="' + l.p.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ') + '" fill="none" stroke="' + LC[l.c] + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" data-dash="' + dash[l.c] + '"/>').join('') + '</svg>' });
      if (document.getElementById('game').classList.contains('cb')) draw.querySelectorAll('polyline').forEach((p) => p.setAttribute('stroke-dasharray', p.dataset.dash));
      const btns = ['black', 'green', 'red'].map((c) => h('button', { class: 'g-round', 'data-c': c, 'data-cb': c, 'aria-label': c + ' line', style: { background: LC[c] } }));
      const box = h('div', { class: 'g-fill g-linewrap' }, draw, h('div', { class: 'g-roundrow' }, btns));
      ctx.body.append(box);
      btns.forEach((b) => gx.tap(bag, b, () => {
        if (locked) return; locked = true;
        if (b.dataset.c === s.ans) { ctx.right(b); ctx.done(); } else ctx.wrong(b, 'The ' + s.ans + ' line was the longest');
      }));
      return { destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(20); gx.fire(btns.find((b) => b.dataset.c === s.ans)); } };
    },
  };
})();
