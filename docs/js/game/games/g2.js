/* Games: card order memory, aquarium, stop the ball, count the pictures, lighter tile. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, A = BS.art;

  // ---------- 6. memorize the order of the orange cards ----------
  BS.games.sequence = {
    manualStart: true,
    plan(rng, d, i) { const len = Math.min(10, 3 + i + Math.floor(d / 2)); return { say: 'Memorize the order of the orange cards, then tap them in that order', limit: 6 + len * 2, len }; },
    mount(ctx) {
      const bag = gx.bag(ctx), len = ctx.spec.len;
      const seq = ctx.rng.shuffle(Array.from({ length: 30 }, (_, i) => i)).slice(0, len);
      let phase = 'watch', k = 0;
      const g = gx.grid(ctx.body, 5, 6, 'g-teal', null);
      const msg = h('div', { class: 'g-float', 'data-msg': '' });
      ctx.body.append(msg);
      if (ctx.preview) [3, 11, 15].forEach((i) => g.cells[i].classList.add('lit'));
      gx.wave(ctx, g);
      const flash = (j) => {
        if (j >= len) { bag.after(300, () => { g.cells.forEach((c) => c.classList.remove('lit')); phase = 'input'; msg.textContent = 'Your turn'; msg.classList.add('on'); bag.after(700, () => msg.classList.remove('on')); ctx.start(); }); return; }
        const c = g.cells[seq[j]];
        c.classList.add('lit'); BS.audio.sfx('dot', j);
        bag.after(520, () => { c.classList.remove('lit'); bag.after(140, () => flash(j + 1)); });
      };
      const intro = bag.after(600, () => flash(0));
      const ahead = (share) => { intro(); phase = 'input'; const n = gx.part(len, share); for (; k < n; k++) { g.cells[seq[k]].classList.add('lit'); ctx.right(null, true); } ctx.progress(k / len); };
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (phase !== 'input' || c.classList.contains('lit')) return;
        if (i === seq[k]) { c.classList.add('lit'); BS.audio.sfx('dot', k); BS.audio.haptic(8); ctx.right(null, true); k++; ctx.progress(k / len); if (k >= len) { phase = 'end'; ctx.done(); } }
        else { phase = 'end'; g.cells[seq[k]].classList.add('good'); ctx.wrong(c, 'You tapped the wrong card'); }
      }));
      return { ahead, destroy() { bag.clear(); g.el.remove(); msg.remove(); }, freeze() { phase = 'end'; }, async bot() { await gx.until(() => phase === 'input'); for (const i of seq.slice(k)) { gx.fire(g.cells[i]); await gx.wait(5); } } };
    },
  };

  // ---------- 7. how full is the aquarium ----------
  BS.games.aquarium = {
    plan(rng) { return { say: 'How much do you think the aquarium is filled?', hint: 'The difference can\u2019t be more than 3%', limit: 24, pct: 12 + rng.int(80), tol: 3 }; },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec, rng = ctx.rng;
      let locked = false;
      const water = h('div', { class: 'g-water', style: { height: s.pct + '%' } });
      const n = Math.max(1, Math.min(4, Math.round(s.pct / 25)));
      for (let i = 0; i < n; i++) {
        const f = h('i', { class: 'g-fish', style: { top: ((i + 0.5) / n) * 100 + '%', left: 6 + rng.int(30) + '%', animationDelay: -rng() * 3 + 's' }, html: A.fish(rng.int(4), 74) });
        water.append(f);
      }
      const tank = h('div', { class: 'g-tank' }, water);
      const left = h('div', { class: 'g-aqleft' }, h('div', { class: 'g-aqq' }, 'How much do you think the aquarium is filled?'));
      const pad = gx.keypad(bag, left, { suffix: '%', onOk(v) {
        if (locked) return; locked = true;
        const err = Math.abs(v - s.pct);
        if (err <= s.tol) { ctx.right(null); ctx.done(1 - err * 0.025, 'Correct answer: ' + s.pct + '%. Your answer: ' + v + '%'); }
        else ctx.wrong(tank, 'You wrote ' + v + '%, but the right answer was ' + s.pct + '%', 'The difference can\u2019t be more than ' + s.tol + '%');
      } });
      const head = h('div', { class: 'g-aqhead' }, h('b', {}, ctx.title || ''), 'Round ' + (ctx.round + 1) + ' of ' + ctx.rounds);
      const box = h('div', { class: 'g-aq' }, head, left, tank);
      ctx.body.append(box);
      if (!ctx.preview && !ctx.mid && !BS.autoBot) water.animate([{ height: '0%' }, { height: s.pct + '%' }], { duration: 600, easing: 'ease-out' });
      return { destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { await pad.type(s.pct); } };
    },
  };

  // ---------- 8. stop the ball ----------
  const CELLS = [5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5];
  BS.games.stopball = {
    plan(rng, d, i) { const target = i ? 44 : 38; return { say: 'Tap to stop the ball. Reach at least ' + target + ' points in 5 tries', limit: 40, target, period: Math.max(1100, 2300 - d * 110 - i * 250) }; },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let t = ctx.rng() * s.period, score = 0, tries = 5, idx = 0, hold = false, over = false;
      const sc = h('b', { 'data-score': '' }, '0'), tl = h('span', {}, '5 attempts left');
      const cells = CELLS.map((v) => h('div', { class: 'g-bcell', 'data-v': v }, String(v)));
      const ball = h('i', { class: 'g-ball' });
      const col = h('div', { class: 'g-bcol' }, cells, ball);
      const box = h('div', { class: 'g-fill g-bwrap' }, h('div', { class: 'g-btop' }, h('div', {}, 'Score: ', sc), tl), col, h('div', { class: 'g-btarget' }, 'Target minimum ' + s.target));
      ctx.body.append(box);
      const place = () => {
        const p = (t % s.period) / s.period, tri = p < 0.5 ? p * 2 : 2 - p * 2;
        idx = Math.min(CELLS.length - 1, Math.floor(tri * CELLS.length));
        ball.style.top = (tri * (CELLS.length - 1) + 0.5) / CELLS.length * 100 + '%';
      };
      place();
      if (!ctx.preview) bag.raf((dt) => { if (!hold && !over) { t += dt; place(); } });
      const stop = () => {
        if (hold || over) return; hold = true;
        const v = CELLS[idx]; score += v; tries--; sc.textContent = score; tl.textContent = tries + (tries === 1 ? ' attempt left' : ' attempts left');
        const c = cells[idx]; c.classList.add('hit'); BS.audio.sfx('dot', v - 4); BS.audio.haptic(12);
        ctx.progress(score / s.target);
        if (score >= s.target) { over = true; ctx.right(null); ctx.done(Math.min(1, 0.85 + (score - s.target) * 0.02), 'Score: ' + score); return; }
        if (!tries) { over = true; ctx.wrong(col, 'You scored ' + score + ', but needed ' + s.target); return; }
        bag.after(550, () => { c.classList.remove('hit'); hold = false; });
      };
      gx.tap(bag, box, stop);
      const ahead = () => { score = s.target >= 44 ? 18 : 15; tries = 3; sc.textContent = score; tl.textContent = '3 attempts left'; ctx.progress(score / s.target); };
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { over = true; }, async bot() { while (!over) { const ok = await gx.until(() => !hold && idx === 5); if (!ok) break; gx.fire(box); await gx.wait(40); } } };
    },
  };

  // ---------- 9. count how many times each picture appears ----------
  BS.games.countpics = {
    manualStart: true,
    plan(rng, d, i) {
      const types = rng.shuffle(['heart', 'camera', 'star', 'house', 'umbrella', 'apple', 'shirt', 'bulb']).slice(0, i ? 3 : 2);
      const total = Math.min(16, 7 + i * 3 + Math.floor(d / 2));
      const stream = types.concat(Array.from({ length: total - types.length }, () => rng.pick(types)));
      return { say: 'Count how many times each picture appears', limit: 14, types, stream: rng.shuffle(stream), ask: rng.pick(types), step: Math.max(480, 900 - d * 40 - i * 80) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let phase = 'watch', pad = null;
      const stage = h('div', { class: 'g-fill g-stream' });
      ctx.body.append(stage);
      const token = (name, cls) => h('div', { class: 'g-token ' + (cls || ''), html: A.token(name) });
      const ask = () => {
        phase = 'ask';
        const want = s.stream.filter((x) => x === s.ask).length;
        stage.replaceChildren(h('div', { class: 'g-askq' }, 'How many times did this picture appear?'), token(s.ask, 'ask'));
        const wrap = h('div', { class: 'g-askpad' });
        stage.append(wrap);
        pad = gx.keypad(bag, wrap, { empty: 'How many?', onOk(v) {
          if (phase !== 'ask') return; phase = 'end';
          if (v === want) { ctx.right(null); ctx.done(); } else ctx.wrong(wrap, 'The right answer was ' + want);
        } });
        ctx.start();
      };
      const show = (j) => {
        if (j >= s.stream.length) { bag.after(500, ask); return; }
        const el = token(s.stream[j], 'fly');
        el.style.animationDuration = (BS.autoBot ? 60 : s.step * 2.2) + 'ms';
        stage.append(el); BS.audio.sfx('tick');
        bag.after(s.step * 2.1, () => el.remove());
        bag.after(s.step, () => show(j + 1));
      };
      let intro = null;
      if (ctx.preview) { stage.append(token(s.types[0]), token(s.types[1])); }
      else intro = bag.after(300, () => show(0));
      const ahead = () => { if (intro) intro(); ask(); };
      return { ahead, destroy() { bag.clear(); stage.remove(); }, freeze() { phase = 'end'; }, async bot() { await gx.until(() => phase === 'ask'); await pad.type(s.stream.filter((x) => x === s.ask).length); } };
    },
  };

  // ---------- 10. the tile with a different shade ----------
  const HUES = [[14, 90, 54], [174, 100, 29], [291, 64, 42], [340, 82, 52], [16, 25, 38]];
  BS.games.shade = {
    plan(rng, d, i) { return { say: 'Tap the tile with a different color', limit: Math.max(7, 14 - d), hsl: HUES[(i + (d > 3 ? rng.int(5) : 0)) % 5], gap: Math.max(4, 17 - i * 2.4 - d) }; },
    mount(ctx) {
      const bag = gx.bag(ctx), [H, S, L] = ctx.spec.hsl, at = ctx.rng.int(30);
      let locked = false;
      const g = gx.grid(ctx.body, 5, 6, 'g-tiles', (c, i) => { c.style.background = 'hsl(' + H + ' ' + S + '% ' + (i === at ? L + ctx.spec.gap : L) + '%)'; });
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked) return; locked = true;
        if (i === at) { c.classList.add('shrink'); ctx.right(null); ctx.done(); }
        else { g.cells[at].classList.add('ring'); ctx.wrong(c, 'You tapped the wrong tile'); }
      }));
      gx.wave(ctx, g);
      return { destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(20); gx.fire(g.cells[at]); } };
    },
  };
})();
