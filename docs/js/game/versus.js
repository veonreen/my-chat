/* BrainSkillz: Versus tab (1v1). Async, same seed: both players get exactly the same level; the better score wins. */
(function () {
  const BS = (window.BS = window.BS || {});
  const h = BS.h, ic = BS.ic, E = BS.engine, store = BS.store;
  const MC = () => window.MC;
  let data = null, busy = false, lvl = 0, box = null;
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const V = (BS.versus = {});

  function paint() { if (BS.ui && BS.ui.tab() === 'versus') BS.ui.refresh(); }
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
      return { text: t ? (j.match.result === 'won' ? 'You won, ' + r.score + ' to ' + t.score + '.' : j.match.result === 'lost' ? 'So close. They scored ' + t.score + '.' : 'A tie.') : 'Score sent. Waiting for their turn.' };
    } catch (e) { return { text: 'Could not send the score. Check your connection.' }; }
  };
  V.playMatch = (m) => BS.play.startMatch(m.level, m.seed, submit(m), 'Level ' + m.level);
  async function challenge() {
    try {
      const j = await BS.sync.post('match/new', { level: lvl });
      V.load(); V.playMatch(j.match);
    } catch (e) { BS.toast(e.code === 'no_partner' ? 'Your friend has not joined yet.' : e.code === 'too_many' ? 'Finish your open matches first.' : 'Could not start. Try again.'); }
  }

  V.render = function (el) {
    box = el;
    if (!BS.sync.signedIn()) {
      el.append(h('div', { class: 'empty' },
        h('div', { class: 'ring', html: ic('versus', 32) }),
        h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Play a friend'),
        h('p', { class: 't14 muted', style: { margin: 0, maxWidth: '280px' } }, 'Sign in to send a challenge. You both play the same level, and the better score wins.'),
        h('button', { class: 'btn pri', 'data-act': 'vs-signin', style: { maxWidth: '280px' }, onclick: () => BS.ui.openSignIn('Sign in to play a friend.') }, 'Sign in')));
      return;
    }
    const maxL = store.unlocked(); if (!lvl || lvl > maxL) lvl = maxL;
    const turn = (data ? data.matches : []).filter((m) => m.result === 'your_turn');
    const stepper = h('div', { class: 'row', style: { justifyContent: 'center', gap: '8px' } },
      h('button', { class: 'icon-btn', 'aria-label': 'Easier', onclick: () => { lvl = Math.max(1, lvl - 1); num.textContent = 'Level ' + lvl; } }, h('span', { html: ic('chevL', 24) })),
      h('div', { class: 'fr t22 num', style: { minWidth: '120px', textAlign: 'center' } }), h('button', { class: 'icon-btn', 'aria-label': 'Harder', onclick: () => { lvl = Math.min(maxL, lvl + 1); num.textContent = 'Level ' + lvl; } }, h('span', { html: ic('chevR', 24) })));
    const num = stepper.children[1]; num.textContent = 'Level ' + lvl;
    const send = h('button', { class: turn.length ? 'btn sec' : 'btn pri', 'data-act': 'vs-new', onclick: challenge }, h('span', { html: ic('versus', 20) }), 'Send a challenge');
    el.append(h('div', { class: 'card', style: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' } },
      h('div', {}, h('h2', { class: 'fr t22', style: { margin: 0 } }, 'Challenge your friend'), h('p', { class: 't14 muted', style: { margin: '4px 0 0' } }, 'Same level, same puzzles. Play whenever you like.')), stepper, send));
    if (data && (data.won || data.lost)) el.append(h('div', { class: 't14 muted', style: { textAlign: 'center' } }, data.won + ' won · ' + data.lost + ' lost'));
    if (data && data.matches.length) {
      el.append(h('div', { class: 'sec-h' }, 'Matches'));
      el.append(h('div', { class: 'list' }, data.matches.map((m) => {
        const tag = { your_turn: ['Your turn', 'p'], waiting: ['Waiting', 'p'], won: ['Won', 'w'], lost: ['Lost', 'l'], tie: ['Tie', 'p'] }[m.result];
        const score = m.mine ? (m.theirs ? m.mine.score + ' – ' + m.theirs.score : m.mine.score + ' – ?') : '';
        return h('div', { class: 'vs-row', 'data-match': m.id }, h('div', { class: 'grow' }, h('div', { class: 't16 w6' }, 'Level ' + m.level), h('div', { class: 't12 muted' }, ago(m.created) + (score ? ' · ' + score : ''))),
          m.result === 'your_turn' ? h('button', { class: 'btn sec', 'data-act': 'vs-play', style: { width: 'auto', height: '40px', padding: '0 20px', fontSize: '14px' }, onclick: () => V.playMatch(m) }, 'Play') : h('span', { class: 'res ' + tag[1] }, tag[0]));
      })));
    } else if (data) el.append(h('p', { class: 't14 muted', style: { textAlign: 'center', margin: 0 } }, 'No matches yet. Send the first one.'));
  };
  window.addEventListener('load', () => { try { MC().api.on('gmatch', () => V.load()); } catch (e) { /* ignore */ } });
})();
