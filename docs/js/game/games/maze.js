/* Maze: drag (or use the arrow keys) to roll the ball from the top-left to the green exit. From d >= 5 only the cells near you are visible. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h;
  const size = (d) => Math.min(12, 5 + Math.floor(d * 0.75));
  function carve(c, rng) {
    const w = Array.from({ length: c * c }, () => 15);        // walls: N=1 E=2 S=4 W=8
    const seen = new Uint8Array(c * c), st = [0]; seen[0] = 1;
    const D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
    while (st.length) {
      const i = st[st.length - 1], x = i % c, y = (i / c) | 0, opts = rng.shuffle(D).filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < c && ny < c && !seen[ny * c + nx]; });
      if (!opts.length) { st.pop(); continue; }
      const [dx, dy, a, b] = opts[0], j = (y + dy) * c + x + dx; w[i] &= ~a; w[j] &= ~b; seen[j] = 1; st.push(j);
    }
    return w;
  }
  function bfs(w, c, from, to) {
    const prev = new Int32Array(c * c).fill(-2); prev[from] = -1; const q = [from];
    for (let k = 0; k < q.length; k++) {
      const i = q[k]; if (i === to) break; const x = i % c, y = (i / c) | 0;
      [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]].forEach(([dx, dy, bit]) => { if (w[i] & bit) return; const j = (y + dy) * c + x + dx; if (prev[j] === -2) { prev[j] = i; q.push(j); } });
    }
    const path = []; for (let i = to; i !== -1 && prev[i] !== -2; i = prev[i]) path.push(i); return path.reverse();
  }
  BS.games.maze = {
    title: 'Maze',
    rule: (d) => (d >= 5 ? 'Drag to the green exit. You only see nearby.' : 'Drag to roll the ball to the green exit.'),
    limit: (d) => { const c = size(d); return Math.max(16, c * c * 0.5 * (1 - Math.min(0.3, d * 0.03)) + 8); },
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, c = size(ctx.d), w = carve(c, rng), fog = ctx.d >= 5, goal = c * c - 1;
      const sol = bfs(w, c, 0, goal), cs = getComputedStyle(document.getElementById('game'));
      const col = (n) => cs.getPropertyValue(n).trim();
      const bb = ctx.body.getBoundingClientRect(), side = Math.floor(Math.min(bb.width, bb.height, 440)), dpr = Math.min(2, window.devicePixelRatio || 1), cell = side / c;
      const cv = h('canvas', { width: Math.round(side * dpr), height: Math.round(side * dpr), style: { width: side + 'px', height: side + 'px', touchAction: 'none', borderRadius: '16px', background: col('--surface'), border: '1.5px solid ' + col('--hair'), boxShadow: 'var(--shadow-s)' } });
      ctx.body.append(cv); const x = cv.getContext('2d'); x.scale(dpr, dpr);
      let pos = 0, px = cell / 2, py = cell / 2; const visited = new Set([0]); let over = false;
      const cx = (i) => (i % c) * cell + cell / 2, cy = (i) => ((i / c) | 0) * cell + cell / 2;
      const vis = (i) => { if (!fog) return true; const dx = Math.abs((i % c) - (pos % c)), dy = Math.abs(((i / c) | 0) - ((pos / c) | 0)); return dx + dy <= 3 || visited.has(i); };
      const hair = col('--hair'), ink = col('--ink'), ok = col('--ok'), paper = col('--paper');
      function draw() {
        x.clearRect(0, 0, side, side); x.lineCap = 'round'; x.lineJoin = 'round';
        x.fillStyle = hair; visited.forEach((i) => { x.beginPath(); x.arc(cx(i), cy(i), cell * 0.16, 0, 6.3); x.fill(); });
        if (vis(goal)) { x.fillStyle = ok; const r = cell * 0.26; x.beginPath(); x.roundRect(cx(goal) - r, cy(goal) - r, 2 * r, 2 * r, r * 0.5); x.fill(); }
        x.strokeStyle = ink; x.lineWidth = Math.max(2, cell * 0.09); x.beginPath();
        for (let i = 0; i < c * c; i++) {
          if (!vis(i)) continue; const X = (i % c) * cell, Y = ((i / c) | 0) * cell, b = w[i], lastRow = ((i / c) | 0) === c - 1, lastCol = (i % c) === c - 1;
          if (b & 1) { x.moveTo(X, Y); x.lineTo(X + cell, Y); }
          if (b & 8) { x.moveTo(X, Y); x.lineTo(X, Y + cell); }
          if ((b & 4) && (lastRow || !vis(i + c))) { x.moveTo(X, Y + cell); x.lineTo(X + cell, Y + cell); }
          if ((b & 2) && (lastCol || !vis(i + 1))) { x.moveTo(X + cell, Y); x.lineTo(X + cell, Y + cell); }
        }
        x.stroke();
        if (fog) { x.fillStyle = paper; x.globalAlpha = 0.93; for (let i = 0; i < c * c; i++) if (!vis(i)) x.fillRect((i % c) * cell, ((i / c) | 0) * cell, cell + 0.5, cell + 0.5); x.globalAlpha = 1; }
        x.fillStyle = 'rgba(28,30,58,.18)'; x.beginPath(); x.arc(px + 1, py + 2.5, cell * 0.27, 0, 6.3); x.fill();
        x.fillStyle = ink; x.beginPath(); x.arc(px, py, cell * 0.27, 0, 6.3); x.fill();
        x.fillStyle = paper; x.globalAlpha = 0.5; x.beginPath(); x.arc(px - cell * 0.08, py - cell * 0.09, cell * 0.07, 0, 6.3); x.fill(); x.globalAlpha = 1;
      }
      bag.raf(() => { if (over) return; px += (cx(pos) - px) * 0.35; py += (cy(pos) - py) * 0.35; draw(); });
      const dirs = { up: [0, -1, 1], right: [1, 0, 2], down: [0, 1, 4], left: [-1, 0, 8] };
      function move(name) {
        if (over) return false; const [dx, dy, bit] = dirs[name];
        if (w[pos] & bit) { BS.audio.sfx('tick'); BS.audio.haptic(6); return false; }
        pos += dy * c + dx; visited.add(pos); BS.audio.sfx('tap');
        ctx.progress(1 - bfs(w, c, pos, goal).length / Math.max(1, sol.length));
        if (pos === goal) { over = true; ctx.right(null); setTimeout(() => ctx.done(), 220); }
        return true;
      }
      let ax = 0, ay = 0, down = false;
      bag.on(cv, 'pointerdown', (e) => { down = true; ax = e.clientX; ay = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
      bag.on(cv, 'pointermove', (e) => {
        if (!down) return; const dx = e.clientX - ax, dy = e.clientY - ay, t = cell * 0.55;
        if (Math.abs(dx) < t && Math.abs(dy) < t) return;
        move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); ax = e.clientX; ay = e.clientY;
      });
      bag.on(cv, 'pointerup', () => { down = false; }); bag.on(cv, 'pointercancel', () => { down = false; });
      bag.on(document, 'keydown', (e) => { const m = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' }[e.key]; if (m) { e.preventDefault(); move(m); } });
      return {
        destroy() { over = true; bag.clear(); cv.remove(); }, freeze() { over = true; },
        async bot(o) {
          for (let k = 1; k < sol.length; k++) {
            await gx.wait(Math.max(o.speed || 0, 16)); const d = sol[k] - sol[k - 1], key = d === 1 ? 'ArrowRight' : d === -1 ? 'ArrowLeft' : d === c ? 'ArrowDown' : 'ArrowUp';
            document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
          }
        },
      };
    },
  };
})();
