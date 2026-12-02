/* Is This Correct?: quick sums, comparisons and number patterns. Tap True or False. */
(function () {
  const BS = window.BS, gx = BS.gx, h = BS.h, ic = BS.ic;
  const count = (d) => (d < 5 ? 8 : 10);
  function make(rng, d) {
    const truth = rng() < 0.5;
    const kinds = d < 1.5 ? ['add', 'sub'] : d < 3 ? ['add', 'sub', 'cmp'] : d < 5.5 ? ['add', 'sub', 'mul', 'cmp'] : ['add', 'sub', 'mul', 'cmp', 'seq', 'seq'];
    const kind = kinds[rng.int(kinds.length)], big = 9 + Math.floor(d * 4);
    const off = () => { const m = Math.max(1, 3 - Math.floor(d / 3)); let o = 1 + rng.int(m); return rng() < 0.5 ? -o : o; };
    let a, b, r, text;
    if (kind === 'add') { a = 2 + rng.int(big); b = 2 + rng.int(big); r = a + b; text = a + ' + ' + b + ' = ' + (truth ? r : r + off()); }
    else if (kind === 'sub') { a = 6 + rng.int(big + 6); b = 1 + rng.int(a - 1); r = a - b; text = a + ' \u2212 ' + b + ' = ' + (truth ? r : Math.max(0, r + off())); if (!truth && r + 0 === Math.max(0, r + 0)) { /* ok */ } }
    else if (kind === 'mul') { a = 2 + rng.int(d < 5 ? 8 : 11); b = 2 + rng.int(d < 5 ? 8 : 11); r = a * b; text = a + ' \u00D7 ' + b + ' = ' + (truth ? r : r + (rng() < 0.5 ? -1 : 1) * (1 + rng.int(Math.max(2, Math.ceil(a / 2))))); }
    else if (kind === 'cmp') { a = 3 + rng.int(big * 2); b = 3 + rng.int(big * 2); if (a === b) b++; const gt = a > b; const op = truth ? (gt ? '>' : '<') : (gt ? '<' : '>'); text = a + ' ' + op + ' ' + b; }
    else { const s = 1 + rng.int(5), step = 2 + rng.int(5); const mult = rng() < 0.3; const seq = []; let v = s; for (let i = 0; i < 4; i++) { seq.push(v); v = mult ? v * 2 : v + step; } const nxt = v; text = seq.join(', ') + ', ' + (truth ? nxt : nxt + off()); }
    const val = text; return { text: val, truth: evaluate(val) };
  }
  function evaluate(t) {
    let m;
    if ((m = t.match(/^(\d+) \+ (\d+) = (\d+)$/))) return +m[1] + +m[2] === +m[3];
    if ((m = t.match(/^(\d+) \u2212 (\d+) = (\d+)$/))) return +m[1] - +m[2] === +m[3];
    if ((m = t.match(/^(\d+) \u00D7 (\d+) = (\d+)$/))) return +m[1] * +m[2] === +m[3];
    if ((m = t.match(/^(\d+) ([<>]) (\d+)$/))) return m[2] === '>' ? +m[1] > +m[3] : +m[1] < +m[3];
    const parts = t.split(', ').map(Number); const a = parts.slice(0, 4), last = parts[4];
    const step = a[1] - a[0], mult = a[1] === a[0] * 2 && a[2] === a[1] * 2 && a[3] === a[2] * 2 && a[0] !== 0 && step !== 0 && !(a[2] - a[1] === step);
    return last === (mult ? a[3] * 2 : a[3] + step);
  }
  BS.games.truefalse = {
    title: 'Is This Correct?',
    rule: () => 'Is the statement true? Be quick.',
    limit: (d) => count(d) * (3.4 - Math.min(d, 9.9) * 0.17) + 3,
    mount(ctx) {
      const bag = gx.bag(), rng = ctx.rng, N = count(ctx.d); let i = 0, cur = null, locked = false;
      const stage = h('div', { style: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', textAlign: 'center', padding: '0 8px' } });
      const stmt = h('div', { class: 'fr t32 num', 'data-statement': '', style: { fontSize: '32px', lineHeight: '40px' } });
      stage.append(stmt);
      const mk = (val, label, icon) => { const b = h('button', { class: 'btn sec tf', 'data-answer': val ? 'true' : 'false', style: { height: '72px', flex: 1 }, html: ic(icon, 24) + '<span>' + label + '</span>' }); gx.tap(bag, b, () => answer(val, b)); return b; };
      const btnF = mk(false, 'False', 'close'), btnT = mk(true, 'True', 'check');
      const row = h('div', { class: 'row', style: { width: '100%', gap: '16px' } }, btnF, btnT);
      const box = h('div', { style: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', gap: '16px' } }, stage, row);
      ctx.body.append(box); ctx.body.style.alignItems = 'stretch';
      const show = () => { cur = make(rng, ctx.d + i * 0.15); stmt.textContent = cur.text; stmt.style.fontSize = cur.text.length <= 10 ? '56px' : '32px'; stmt.style.lineHeight = cur.text.length <= 10 ? '60px' : '40px'; stmt.dataset.truth = cur.truth ? '1' : '0'; BS.anim(stmt, [{ opacity: 0, transform: 'translateY(8px) scale(.97)' }, { opacity: 1, transform: 'none' }], 240); };
      const answer = (val, b) => {
        if (locked) return;
        if (val === cur.truth) { ctx.right(b); i++; ctx.progress(i / N); if (i >= N) { locked = true; ctx.done(); } else show(); }
        else { ctx.wrong(b); ctx.progress(i / N); }
      };
      const key = (e) => { if (e.key === 'ArrowRight' || e.key === 't') answer(true, btnT); else if (e.key === 'ArrowLeft' || e.key === 'f') answer(false, btnF); };
      bag.on(document, 'keydown', key);
      show();
      return { destroy() { bag.clear(); box.remove(); ctx.body.style.alignItems = ''; }, freeze() { locked = true; }, async bot(o) { for (let n = 0; n < N; n++) { await gx.wait(o.speed || 0); gx.fire(cur.truth ? btnT : btnF); await gx.wait(10); } } };
    },
  };
})();
