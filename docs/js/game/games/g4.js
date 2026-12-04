/* Games: swipe the bars, quick maths, lowest sound, day logic, sad faces. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, A = BS.art;

  /** Horizontal swipe on an element: fn(dir) with dir -1 (left) or 1 (right). */
  gx.swipe = function (bag, el, fn, onMove) {
    let x0 = null, id = null;
    bag.on(el, 'pointerdown', (e) => { e.preventDefault(); x0 = e.clientX; id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* synthetic */ } });
    bag.on(el, 'pointermove', (e) => { if (x0 != null && e.pointerId === id && onMove) onMove(e.clientX - x0); });
    const end = (e) => { if (x0 == null || e.pointerId !== id) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 36) fn(dx > 0 ? 1 : -1); else if (onMove) onMove(0); };
    bag.on(el, 'pointerup', end); bag.on(el, 'pointercancel', () => { x0 = null; if (onMove) onMove(0); });
  };
  gx.fireSwipe = function (el, dir) {
    const o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', button: 0 };
    el.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ clientX: 200, clientY: 200 }, o)));
    el.dispatchEvent(new PointerEvent('pointerup', Object.assign({ clientX: 200 + dir * 120, clientY: 200 }, o)));
  };

  // ---------- 16. swipe the bars ----------
  BS.games.swipebars = {
    plan(rng, d, i) {
      const four = i > 0 || d > 4;
      const map = four ? { red: -1, green: -1, yellow: 1, blue: 1 } : { red: -1, yellow: 1 };
      const n = Math.min(26, 16 + i * 4 + Math.floor(d));
      return { say: four ? 'Swipe RED and GREEN bars left, YELLOW and BLUE bars right' : 'Swipe the RED bars left and the YELLOW bars right', limit: 8 + n * 1.2, map, list: Array.from({ length: n }, () => rng.pick(Object.keys(map))) };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec;
      let done = 0, next = 0, locked = false;
      const list = h('div', { class: 'g-bars' });
      ctx.body.append(list);
      const add = (anim) => {
        if (next >= s.list.length) return;
        const c = s.list[next++];
        const el = h('div', { class: 'g-bar', 'data-c': c, 'data-cb': c, style: { background: gx.C[c] } });
        list.append(el);
        if (anim && !BS.autoBot) el.animate([{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180 });
        gx.swipe(bag, el, (dir) => {
          if (locked || el.dataset.gone) return;
          if (dir === s.map[c]) {
            el.dataset.gone = '1'; el.style.transition = 'transform .18s ease-in, opacity .18s'; el.style.transform = 'translateX(' + dir * 110 + '%)'; el.style.opacity = '0';
            BS.audio.sfx('swoosh'); BS.audio.haptic(6); ctx.right(null, true); done++; ctx.progress(done / s.list.length);
            bag.after(BS.autoBot ? 5 : 170, () => { el.remove(); add(true); });
            if (done >= s.list.length) { locked = true; ctx.done(); }
          } else { locked = true; el.style.transform = 'translateX(' + dir * 30 + '%)'; ctx.wrong(el, 'You swiped the wrong way'); }
        }, (dx) => { if (!locked && !el.dataset.gone) el.style.transform = dx ? 'translateX(' + dx + 'px)' : ''; });
      };
      for (let i = 0; i < 18; i++) add(false);          // more than fit: the list runs off the bottom edge
      const ahead = (share) => { const n = gx.part(s.list.length, share); for (; done < n; done++) { list.firstElementChild.remove(); add(false); ctx.right(null, true); } ctx.progress(done / s.list.length); };
      return { ahead, destroy() { bag.clear(); list.remove(); }, freeze() { locked = true; }, async bot() { while (!locked) { const el = [...list.children].find((x) => !x.dataset.gone); if (el) gx.fireSwipe(el, s.map[el.dataset.c]); await gx.wait(12); } } };
    },
  };

  /** A question with 4 orange answers. items = [text, answer, options] */
  function quiz(ctx, text, answer, options, reason) {
    const bag = gx.bag(ctx);
    let locked = false;
    const box = h('div', { class: 'g-fill g-quiz' }, h('div', { class: 'g-q g-mid' }, h('div', { class: 'g-stmt big' }, text)));
    ctx.body.append(box);
    const c = gx.choices(bag, box, options.map((v) => ({ label: v, value: v })), (v, b) => {
      if (locked) return; locked = true;
      if (String(v) === String(answer)) { b.classList.add('good'); ctx.right(null); ctx.done(); }
      else { c.byValue(answer).classList.add('good'); ctx.wrong(b, reason || 'You chose an incorrect answer!', 'The correct answer was ' + answer); }
    });
    return { destroy() { bag.clear(); box.remove(); }, freeze() { locked = true; }, async bot() { await gx.wait(20); gx.fire(c.byValue(answer)); } };
  }

  // ---------- 17. quick maths ----------
  BS.games.maths = {
    plan(rng, d, i) {
      let text, ans;
      const lvl = Math.min(3, i + Math.floor(d / 3));
      if (lvl === 0) { const a = 10 + rng.int(60), b = 10 + rng.int(60); text = a + ' + ' + b; ans = a + b; }
      else if (lvl === 1) { const a = 20 + rng.int(90), b = 2 + rng.int(18), c = 2 + rng.int(8); text = a + ' \u2212 ' + b + ' \u00D7 ' + c; ans = a - b * c; }
      else if (lvl === 2) { const a = 50 + rng.int(80), b = 10 + rng.int(30), c = 2 + rng.int(7), q = 2 + rng.int(8); text = a + ' \u2212 ' + b + ' + ' + c * q + ' : ' + c; ans = a - b + q; }
      else { const a = 40 + rng.int(90), b = 10 + rng.int(40), c = 2 + rng.int(7), q = 3 + rng.int(9), e = 2 + rng.int(9); text = a + ' \u2212 ' + b + ' + ' + c * q + ' : ' + c + ' \u2212 ' + e; ans = a - b + q - e; }
      const opts = new Set([ans]); const near = [1, -1, 2, -2, 10, -10, 18, -18, 4, -6];
      while (opts.size < 4) opts.add(ans + rng.pick(near));
      return { say: 'Choose the correct answer!', limit: Math.max(12, 22 - d + lvl * 3), text: text + ' = ?', ans, opts: rng.shuffle([...opts]) };
    },
    mount(ctx) { const s = ctx.spec; return quiz(ctx, s.text, s.ans, s.opts); },
  };

  // ---------- 18. which sound was the lowest / highest ----------
  BS.games.sounds = {
    manualStart: true,
    plan(rng, d, i) {
      const n = Math.min(5, 2 + i + (d > 5 ? 1 : 0)), low = rng() < 0.6 || d < 1;
      const base = [300, 380, 470, 570, 690, 830], gap = Math.max(1, 2 - Math.floor(d / 4));
      let idx = rng.shuffle([0, 1, 2, 3, 4, 5]).slice(0, n);
      if (gap > 1 && n <= 3) idx = rng.shuffle([0, 2, 4]).slice(0, n).map((x) => x + rng.int(2));
      const freqs = idx.map((k) => base[k]);
      const ext = low ? Math.min(...freqs) : Math.max(...freqs);
      return { say: 'Listen carefully to the following sounds', hint: 'Turn your volume up', limit: 9, low, freqs, ans: freqs.indexOf(ext) + 1 };
    },
    mount(ctx) {
      const bag = gx.bag(ctx), s = ctx.spec, n = s.freqs.length;
      let phase = 'listen';
      const cap = h('div', { class: 'g-listen' }, 'Listen..');
      const row = h('div', { class: 'g-sndrow' });
      const btns = s.freqs.map((f, i) => h('button', { class: 'g-ob g-snd', 'data-n': i + 1, 'aria-label': 'Sound ' + (i + 1), style: { visibility: ctx.preview ? '' : 'hidden', marginTop: i % 3 === 2 ? 'calc(78 * var(--u))' : '0' } }, String(i + 1)));
      row.append(...btns);
      const box = h('div', { class: 'g-fill g-sounds' }, cap, row);
      ctx.body.append(box);
      const play = (i) => {
        if (i >= n) { bag.after(250, () => { phase = 'pick'; cap.textContent = 'Which was the ' + (s.low ? 'lowest' : 'highest') + ' sound?'; ctx.start(); }); return; }
        btns[i].style.visibility = ''; BS.audio.note(s.freqs[i], 560);
        if (!BS.autoBot) btns[i].animate([{ transform: 'scale(0)' }, { transform: 'scale(1.18)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 300 });
        bag.after(950, () => play(i + 1));
      };
      const intro = bag.after(500, () => play(0));
      const ahead = () => { intro(); btns.forEach((b) => { b.style.visibility = ''; }); phase = 'pick'; cap.textContent = 'Which was the ' + (s.low ? 'lowest' : 'highest') + ' sound?'; ctx.start(); };
      btns.forEach((b, i) => gx.tap(bag, b, () => {
        if (phase !== 'pick') return; phase = 'end';
        if (i + 1 === s.ans) { ctx.right(b); ctx.done(); } else { btns[s.ans - 1].classList.add('good'); ctx.wrong(b, 'The correct answer was: ' + s.ans); }
      }));
      return { ahead, destroy() { bag.clear(); box.remove(); }, freeze() { phase = 'end'; }, async bot() { await gx.until(() => phase === 'pick'); gx.fire(btns[s.ans - 1]); } };
    },
  };

  // ---------- 19. day logic ----------
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  BS.games.days = {
    plan(rng, d, i) {
      const day = rng.int(7), kind = Math.min(2, i + (d > 4 ? 1 : 0)), add = 5 + rng.int(8 + Math.floor(d * 4)), back = 2 + rng.int(4);
      let text, ans;
      if (kind === 0) { text = 'If today is ' + DAYS[day] + ', what day will it be after ' + add + ' days?'; ans = (day + add) % 7; }
      else if (kind === 1) { text = 'If yesterday was ' + DAYS[day] + ', what day will it be ' + add + ' days from today?'; ans = (day + 1 + add) % 7; }
      else { text = 'If ' + back + ' days ago it was ' + DAYS[day] + ', what day will it be ' + add + ' days from today?'; ans = (day + back + add) % 7; }
      const opts = new Set([ans]); while (opts.size < 4) opts.add(rng.int(7));
      return { say: 'Choose the correct answer!', limit: Math.max(18, 30 - d + kind * 3), text, ans: DAYS[ans], opts: rng.shuffle([...opts]).map((x) => DAYS[x]) };
    },
    mount(ctx) { const s = ctx.spec; return quiz(ctx, s.text, s.ans, s.opts); },
  };

  // ---------- 20. find all the sad faces ----------
  const face = (sad) => '<svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><circle class="g-fc" cx="20" cy="20" r="17" fill="none" stroke="#222" stroke-width="2.6"/><circle cx="14" cy="16" r="2.2" fill="#222"/><circle cx="26" cy="16" r="2.2" fill="#222"/><path d="' + (sad ? 'M13 28q7-6 14 0' : 'M13 25q7 6 14 0') + '" fill="none" stroke="#222" stroke-width="2.6" stroke-linecap="round"/></svg>';
  BS.games.faces = {
    plan(rng, d, i) { const k = Math.min(10, 3 + i + Math.floor(d / 3)); return { say: 'Find and tap all the sad faces', limit: Math.max(16, 30 - d * 1.5 + k), at: rng.shuffle(Array.from({ length: 84 }, (_, x) => x)).slice(0, k) }; },
    mount(ctx) {
      const bag = gx.bag(ctx), at = new Set(ctx.spec.at);
      let found = 0, locked = false;
      const g = gx.grid(ctx.body, 7, 12, 'g-faces', (c, i) => { c.innerHTML = face(at.has(i)); });
      if (ctx.preview) [...at].forEach((i) => g.cells[i].classList.add('found'));
      g.cells.forEach((c, i) => gx.tap(bag, c, () => {
        if (locked || c.classList.contains('found')) return;
        if (at.has(i)) { c.classList.add('found'); ctx.right(c); found++; ctx.progress(found / at.size); if (found === at.size) { locked = true; ctx.done(); } }
        else { locked = true; at.forEach((k) => g.cells[k].classList.add('found')); ctx.wrong(c, 'That face was not sad'); }
      }));
      gx.wave(ctx, g);
      const ahead = (share) => { [...at].slice(0, gx.part(at.size, share)).forEach((i) => { g.cells[i].classList.add('found'); found++; ctx.right(null, true); }); ctx.progress(found / at.size); };
      return { ahead, destroy() { bag.clear(); g.el.remove(); }, freeze() { locked = true; }, async bot() { for (const i of at) { gx.fire(g.cells[i]); await gx.wait(5); } } };
    },
  };
})();
