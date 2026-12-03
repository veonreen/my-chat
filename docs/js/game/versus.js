/* BrainSkillz: Multiplayer (1v1). Async, same seed: both players get exactly the same level; the better score wins. */
(function () {
  const BS = (window.BS = window.BS || {});
  const h = BS.h, store = BS.store;
  const MC = () => window.MC;
  let data = null, busy = false, lvl = 0;
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const V = (BS.versus = {});
  const tap = () => { BS.audio.sfx('button'); BS.audio.haptic(6); };

  function paint() { if (BS.ui && BS.ui.screen() === 'multi') BS.ui.refresh(); }
  V.load = async function () {
    if (!BS.sync.signedIn() || busy) return;
    busy = true;
    try {
      const j = await BS.sync.post('match/list', {}); data = j;
      store.set((s) => {
        s.matchWon = s.matchWon || [];
        j.matches.forEach((m) => { if (m.result === 'won' && !s.matchWon.includes(m.id)) { s.matchWon.push(m.id); s.brains += s.matchWon.length === 1 ? 2 : 0; s.xp += 15; s.wallet_upd = Date.now(); } });
      });
    } catch (e) { /* offline: keep what we had */ }
    busy = false; paint();
  };
  const submit = (m) => async (r) => {
    try {
      const j = await BS.sync.post('match/submit', { id: m.id, score: r.score, ms: r.ms });
      V.load();
      const t = j.match.theirs;
      return { text: t ? (j.match.result === 'won' ? 'You won, ' + r.score + ' to ' + t.score + '!' : j.match.result === 'lost' ? 'So close. They scored ' + t.score + '.' : 'It is a tie!') : 'Score sent. Waiting for their turn.' };
    } catch (e) { return { text: 'Could not send the score. Check your connection.' }; }
  };
  V.playMatch = (m) => BS.play.startMatch(m.level, m.seed, submit(m));
  async function challenge() {
    try {
      const j = await BS.sync.post('match/new', { level: lvl });
      V.load(); V.playMatch(j.match);
    } catch (e) { BS.toast(e.code === 'no_partner' ? 'Your friend has not joined yet.' : e.code === 'too_many' ? 'Finish your open matches first.' : 'Could not start. Try again.'); }
  }

  V.render = function (el) {
    if (!BS.sync.signedIn()) {
      el.append(h('p', { class: 'g-mp' }, 'Play the same level as your friend. The better score wins.'),
        h('p', { class: 'g-mp sm' }, 'Sign in to send a challenge.'),
        h('button', { class: 'g-menu', 'data-act': 'vs-signin', onclick: () => { tap(); BS.ui.openSignIn('Sign in to play a friend.'); } }, 'Sign in'));
      return;
    }
    const maxL = store.cleared() + 3; if (!lvl || lvl > maxL) lvl = Math.max(1, store.cleared() || 1);
    while (lvl > 1 && !store.isOpen(lvl)) lvl--;
    const num = h('b', { 'data-vslevel': '' }, 'LEVEL ' + lvl);
    const step = (d) => () => { tap(); const n = lvl + d; if (n >= 1 && store.isOpen(n)) { lvl = n; num.textContent = 'LEVEL ' + lvl; } };
    el.append(h('div', { class: 'g-vsstep' }, h('button', { class: 'g-ob g-nav', 'aria-label': 'Lower level', html: BS.art.glyph('left', 22), onclick: step(-1) }), num, h('button', { class: 'g-ob g-nav', 'aria-label': 'Higher level', html: BS.art.glyph('right', 22), onclick: step(1) })),
      h('button', { class: 'g-menu', 'data-act': 'vs-new', onclick: () => { tap(); challenge(); } }, 'Send a challenge'));
    if (data && (data.won || data.lost)) el.append(h('p', { class: 'g-mp sm' }, 'Wins ' + data.won + ' \u00B7 Losses ' + data.lost));
    if (data && data.matches.length) {
      el.append(h('div', { class: 'g-vslist' }, data.matches.map((m) => {
        const tag = { your_turn: 'Your turn', waiting: 'Waiting', won: 'Won', lost: 'Lost', tie: 'Tie' }[m.result];
        const score = m.mine ? (m.theirs ? m.mine.score + ' : ' + m.theirs.score : m.mine.score + ' : ?') : '';
        return h('div', { class: 'g-vsrow', 'data-match': m.id }, h('div', {}, h('b', {}, 'Level ' + m.level), h('small', {}, ago(m.created) + (score ? ' \u00B7 ' + score : ''))),
          m.result === 'your_turn' ? h('button', { class: 'g-ob g-vsplay', 'data-act': 'vs-play', onclick: () => { tap(); V.playMatch(m); } }, 'Play') : h('span', { class: 'g-tag ' + m.result }, tag));
      })));
    } else if (data) el.append(h('p', { class: 'g-mp sm' }, 'No matches yet. Send the first one.'));
  };
  window.addEventListener('load', () => { try { MC().api.on('gmatch', () => V.load()); } catch (e) { /* ignore */ } });
})();
