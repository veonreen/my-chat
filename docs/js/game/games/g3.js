/* Games: picture memory, follow the donut, light bulbs, order the shades, colour memory. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, A = BS.art;

  // ---------- 11. tap when the memorised picture comes back ----------
  BS.games.picmem = {
    manualStart: true,
    plan(rng, d) {
      const pool = rng.shuffle(A.ICONS).slice(0, 7);
      const pics = pool.map((name) => ({ name }));
      const at = 3 + rng.int(5);
      const stream = []; let prev = -1;
      for (let i = 0; i < at; i++) { let k; do { k = 1 + rng.int(6); } while (k === prev); stream.push(k); prev = k; }
      stream.push(0);
      return { say: 'Memorize this picture', hint: 'Then tap the screen when you see it again', limit: 20, bg: 'bubbles', pics, stream, step: Math.max(620, 1050 - d * 55) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let phase = 'memo', j = -1, shownAt = 0;
      const cap = h('div', { class: 'g-cap' }, 'Memorize this picture');
      const slot = h('div', { class: 'g-slot' });
      const box = h('div', { class: 'g-fill g-picmem' }, slot, cap);
      ctx.body.append(box);
      const draw = (k) => {
        const el = h('div', { class: 'g-pic', 'data-k': k, html: A.token(s.pics[k].name) });
        slot.replaceChildren(el);
        if (!ctx.preview && !BS.autoBot) el.animate([{ transform: 'translateX(105%)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
      };
      const next = () => {
        j++; if (j >= s.stream.length) return;
        draw(s.stream[j]); shownAt = performance.now(); BS.audio.sfx('tick');
        bag.after(s.stream[j] === 0 ? s.step * 1.7 : s.step, () => {
          if (phase !== 'watch') return;
          if (s.stream[j] === 0) { phase = 'end'; ctx.wrong(slot, 'You missed the picture'); } else next();
        });
      };
      draw(0);
      const intro = bag.after(2600, () => { cap.textContent = 'Tap the picture you memorized'; slot.replaceChildren(); bag.after(600, () => { phase = 'watch'; ctx.start(); next(); }); });
      const ahead = (share) => { intro(); cap.textContent = 'Tap the picture you memorized'; phase = 'watch'; j = Math.max(-1, Math.floor((s.stream.length - 1) * share) - 1); ctx.start(); next(); };
      gx.tap(bag, box, () => {
        if (phase !== 'watch' || j < 0) return; phase = 'end';
        if (s.stream[j] === 0) { const ms = performance.now() - shownAt; ctx.right(slot.firstChild); ctx.time(ms, 1500); ctx.done(1, 'Your reaction: ' + (ms / 1000).toFixed(2) + ' s'); }
        else ctx.wrong(slot, 'That was a different picture');
      });
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { phase = 'end'; }, async bot() { await gx.until(() => phase === 'watch' && j >= 0 && s.stream[j] === 0); gx.fire(box); } };
    },
  };

  // ---------- 12. follow the donut under the gift boxes ----------
  BS.games.shell = {
    manualStart: true,
    plan(rng, d, i) {
      const k = 4 + i + Math.floor(d / 1.5), start = rng.int(3), swaps = [];
      for (let n = 0; n < k; n++) { const a = rng.int(3); swaps.push([a, (a + 1 + rng.int(2)) % 3]); }
      return { say: 'Follow the box with the donut', limit: 9, start, swaps, dur: Math.max(170, 440 - i * 45 - d * 16) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let phase = 'watch';
      const pos = [0, 1, 2];                                     // pos[box] = slot
      const donut = h('i', { class: 'g-donut', html: A.donut(66) });
      const boxes = [0, 1, 2].map((b) => h('button', { class: 'g-gift', 'data-box': b, 'aria-label': 'Box ' + (b + 1), html: A.gift('100%') }));
      const row = h('div', { class: 'g-giftrow' }, donut, boxes);
      const wrap = h('div', { class: 'g-fill g-mid' }, row, h('div', { class: 'g-shellround' }, 'Round ' + (ctx.round + 1) + ' of ' + ctx.rounds));
      ctx.body.append(wrap);
      const left = (slot) => (slot * 33.333) + '%';
      const place = () => boxes.forEach((el, b) => { el.style.left = left(pos[b]); });
      place(); donut.style.left = left(s.start);
      boxes[s.start].classList.add('up');
      const reveal = (b) => { donut.style.left = left(pos[b]); donut.style.visibility = ''; boxes[b].classList.add('up'); };
      const run = (n) => {
        if (n >= s.swaps.length) { row.style.transform = 'none'; phase = 'pick'; ctx.start(); return; }
        const [x, y] = s.swaps[n], a = pos.indexOf(x), b = pos.indexOf(y), t = pos[a]; pos[a] = pos[b]; pos[b] = t;
        const dur = ctx.t(s.dur);
        boxes[a].style.transitionDuration = boxes[b].style.transitionDuration = dur + 'ms';
        boxes[a].style.zIndex = 3; boxes[b].style.zIndex = 2;
        row.style.transitionDuration = dur + 'ms'; row.style.transform = 'translateY(' + Math.round((ctx.rng() - 0.42) * 190) + 'px)';      // the whole row bobs while the boxes trade places
        place(); BS.audio.sfx('tick');
        bag.after(s.dur + 40, () => run(n + 1));
      };
      const intro = bag.after(1100, () => { boxes[s.start].classList.remove('up'); bag.after(420, () => { donut.style.visibility = 'hidden'; run(0); }); });
      const ahead = () => {
        intro(); boxes[s.start].classList.remove('up'); donut.style.visibility = 'hidden';
        s.swaps.forEach(([x, y]) => { const a = pos.indexOf(x), b = pos.indexOf(y), t = pos[a]; pos[a] = pos[b]; pos[b] = t; });
        place(); phase = 'pick'; ctx.start();
      };
      boxes.forEach((el, b) => gx.tap(bag, el, () => {
        if (phase !== 'pick') return; phase = 'end';
        reveal(b === s.start ? b : s.start);
        if (b === s.start) { ctx.right(null); ctx.done(); } else ctx.wrong(el, 'The donut was in another box');
      }));
      return { ahead, destroy() { bag.clear(); wrap.remove(); }, freeze() { phase = 'end'; }, async bot() { await gx.until(() => phase === 'pick'); gx.fire(boxes[s.start]); } };
    },
  };

  // ---------- 13. light all the bulbs ----------
  const bulbSvg = '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g class="g-bulbglass"><ellipse cx="50" cy="34" rx="48" ry="33"/><path d="M30 60h40v18H30ZM30 83h40c-2 9-10 14-20 14s-18-5-20-14Z"/></g></svg>';
  BS.games.bulbs = {
    plan(rng, d, i) { const k = Math.min(7, 2 + i + Math.floor(d / 3)); return { say: 'Light all the bulbs', hint: 'A tap also switches the bulbs next to it', limit: 25 + k * 8, taps: rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, k) }; },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      const on = Array(9).fill(true);
      const flipAt = (i) => { const x = i % 3, y = Math.floor(i / 3); [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = x + dx, b = y + dy; if (a >= 0 && a < 3 && b >= 0 && b < 3) on[b * 3 + a] = !on[b * 3 + a]; }); };
      s.taps.forEach(flipAt);
      let locked = false;
      const g = gx.grid(ctx.body, 3, 3, 'g-bulbs', (c) => { c.innerHTML = bulbSvg; });
      const paint = () => g.cells.forEach((c, i) => c.classList.toggle('on', on[i]));
      paint(); gx.wave(ctx, g);
      let used = 0;
      const ahead = (share) => { used = gx.part(s.taps.length, share); s.taps.slice(0, used).forEach(flipAt); paint(); ctx.progress(on.filter(Boolean).length / 9); };
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked) return;
        flipAt(i); paint(); BS.audio.sfx('dot', on[i] ? 4 : 1); BS.audio.haptic(8);
        ctx.progress(on.filter(Boolean).length / 9);
        if (on.every(Boolean)) { locked = true; ctx.right(null); ctx.done(); }
      }));
      return { ahead, destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { for (const i of s.taps.slice(used)) { gx.fire(g.cells[i]); await gx.wait(10); } } };
    },
  };

  // ---------- 14. order the shades ----------
  BS.games.shadeorder = {
    plan(rng, d, i) { const desc = i % 2 === 1; return { say: 'Tap the colors from ' + (desc ? 'darkest to lightest' : 'lightest to darkest'), limit: Math.max(24, 40 - d * 1.5), desc, hue: i > 1 || d > 3 ? [14, 210, 130, 280][rng.int(4)] : 14 }; },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      const shades = Array.from({ length: 12 }, (_, i) => 94 - i * 7.3);             // lightness, light -> dark
      const mix = ctx.rng.shuffle(shades.map((_, i) => i));
      const order = shades.map((_, i) => i); if (s.desc) order.reverse();
      let k = 0, locked = false;
      const g = gx.grid(ctx.body, 3, 4, 'g-cards', (c, i) => { c.style.background = 'hsl(' + s.hue + ' 100% ' + shades[mix[i]] + '%)'; c.dataset.s = mix[i]; });
      const cellOf = (v) => g.cells[mix.indexOf(v)];
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked || c.classList.contains('gone')) return;
        if (mix[i] === order[k]) { c.classList.add('gone'); ctx.right(null); k++; ctx.progress(k / 12); if (k === 12) { locked = true; ctx.done(); } }
        else { locked = true; cellOf(order[k]).classList.add('ring'); ctx.wrong(c, 'That color was out of order'); }
      }));
      gx.wave(ctx, g);
      const ahead = (share) => { const n = gx.part(order.length, share); for (; k < n; k++) { cellOf(order[k]).classList.add('gone'); ctx.right(null, true); } ctx.progress(k / 12); };
      return { ahead, destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { for (const v of order) { gx.fire(cellOf(v)); await gx.wait(5); } } };
    },
  };

  // ---------- 15. remember the background colour ----------
  const hsv2rgb = (hh, s, v) => { const f = (n) => { const k = (n + hh / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)].map((x) => Math.round(x * 255)); };
  const hex = (c) => c.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  const accuracy = (a, b) => Math.max(0, 1 - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 360);
  BS.games.colormem = {
    plan(rng, d, i) {
      const need = [50, 65, 75][Math.min(2, i)];
      const rgb = hsv2rgb(rng.int(360), 0.55 + rng() * 0.45, 0.45 + rng() * 0.5);
      return { say: i ? 'Now memorize the new background color' : 'Memorize the background color', hint: 'You need at least ' + need + '% accuracy', limit: 30, need, rgb, introBg: '#' + hex(rgb) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let hue = 0, sat = 0, val = 0, locked = false;
      const mark = h('i', { class: 'g-svmark' }), sv = h('div', { class: 'g-sv', 'aria-label': 'Shade' }, mark);
      const hm = h('i', { class: 'g-huemark' }), hb = h('div', { class: 'g-hue', 'aria-label': 'Hue' }, hm);
      const sw = h('div', { class: 'g-swatch' }), hx = h('div', { class: 'g-hex' });
      const ok = h('button', { class: 'g-ok', 'data-act': 'color-ok' }, 'OK');
      const dlg = h('div', { class: 'g-picker' }, h('div', { class: 'g-picktitle' }, 'Pick the color and press OK'), h('div', { class: 'g-pickrow' }, sv, hb), h('div', { class: 'g-pickrow2' }, sw, hx), h('div', { class: 'g-pickfoot' }, ok));
      const box = h('div', { class: 'g-fill g-mid g-pickwrap' }, dlg, h('div', { class: 'g-pickhint' }, s.say + '. ' + s.hint + '.'), h('div', { class: 'g-pickround' }, 'Round ' + (ctx.round + 1) + ' of ' + ctx.rounds));
      ctx.body.append(box);
      const paint = () => {
        sv.style.background = 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(' + hue + ' 100% 50%))';
        mark.style.left = sat * 100 + '%'; mark.style.top = (1 - val) * 100 + '%'; hm.style.top = (1 - hue / 360) * 100 + '%';
        const c = hsv2rgb(hue % 360, sat, val); sw.style.background = '#' + hex(c); hx.textContent = '# ' + hex(c);
      };
      const drag = (el, fn) => {
        let id = null;
        const move = (e) => { const r = el.getBoundingClientRect(); fn(gx.clamp((e.clientX - r.left) / r.width, 0, 1), gx.clamp((e.clientY - r.top) / r.height, 0, 1)); paint(); };
        bag.on(el, 'pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* synthetic */ } move(e); });
        bag.on(el, 'pointermove', (e) => { if (e.pointerId === id) move(e); });
        bag.on(el, 'pointerup', () => { id = null; }); bag.on(el, 'pointercancel', () => { id = null; });
      };
      drag(sv, (x, y) => { sat = x; val = 1 - y; });
      drag(hb, (x, y) => { hue = (1 - y) * 360; });
      const submit = (mine) => {
        if (locked) return; locked = true;
        const acc = accuracy(mine, s.rgb) * 100, txt = 'Your accuracy: ' + acc.toFixed(2) + '%';
        if (acc >= s.need) { ctx.right(null); ctx.done(Math.min(1, 0.75 + 0.25 * (acc - s.need) / (96 - s.need)), txt); }
        else ctx.wrong(sw, txt, 'You needed at least ' + s.need + '%');
      };
      gx.tap(bag, ok, () => submit(hsv2rgb(hue % 360, sat, val)));
      paint();
      const ahead = (share) => { hue = ctx.rng.int(360); sat = 0.35 + share * 0.5; val = 0.8 - share * 0.4; paint(); };
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(20); submit(s.rgb); } };
    },
  };
})();
