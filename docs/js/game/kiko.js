/* BrainSkillz: Kiko, the fox cub. Original art, flat shapes, no outlines. Only on Home, Results, level-up and the alert screen.
 * Poses (CSS classes on .kiko): idle (breathing + tail sway), blink (set by a timer), nod, cheer, think. */
(function () {
  const BS = (window.BS = window.BS || {});
  const FUR = '#E88A4C', FUR_D = '#CF6E3A', CREAM = '#FFF4E4', INK = '#1C1E3A', BLUSH = '#E8806F';
  BS.KIKO = { FUR, FUR_D, CREAM, INK };
  // the same path data is used by the Android alert screen (drawn with Canvas), keep both in step.
  const svg = [
    '<svg class="kiko-svg" viewBox="0 0 240 240" width="100%" height="100%" aria-hidden="true">',
    '<ellipse class="k-shadow" cx="120" cy="222" rx="62" ry="7" fill="' + INK + '" opacity=".08"/>',
    '<g class="k-tail"><path d="M150 206C206 214 238 172 222 120 216 100 204 92 192 98 202 134 184 166 142 176Z" fill="' + FUR + '"/>',
    '<path d="M222 120C216 100 204 92 192 98 191 103 191 108 193 112 201 114 207 117 210 124 214 125 219 124 222 120Z" fill="' + CREAM + '"/></g>',
    '<g class="k-bodyg"><path d="M82 142C66 176 70 220 120 220S174 176 158 142Z" fill="' + FUR + '"/>',
    '<ellipse cx="120" cy="190" rx="26" ry="28" fill="' + CREAM + '"/>',
    '<ellipse cx="98" cy="219" rx="15" ry="7.5" fill="' + FUR_D + '"/><ellipse cx="142" cy="219" rx="15" ry="7.5" fill="' + FUR_D + '"/></g>',
    '<g class="k-head">',
    '<path d="M62 84C52 58 52 34 60 20 62 15 68 15 72 19L104 50Z" fill="' + FUR + '"/><path d="M178 84C188 58 188 34 180 20 178 15 172 15 168 19L136 50Z" fill="' + FUR + '"/>',
    '<path d="M67 62C64 48 65 38 68 30L90 50Z" fill="' + FUR_D + '"/><path d="M173 62C176 48 175 38 172 30L150 50Z" fill="' + FUR_D + '"/>',
    '<path d="M54 100C54 62 82 46 120 46S186 62 186 100C186 134 158 154 120 154S54 134 54 100Z" fill="' + FUR + '"/>',
    '<path d="M56 104C74 114 96 108 120 128 144 108 166 114 184 104 180 136 156 154 120 154S60 136 56 104Z" fill="' + CREAM + '"/>',
    '<circle cx="76" cy="118" r="8" fill="' + BLUSH + '" opacity=".28"/><circle cx="164" cy="118" r="8" fill="' + BLUSH + '" opacity=".28"/>',
    '<g class="k-eyes"><ellipse class="k-eye" cx="92" cy="98" rx="7.5" ry="9.5" fill="' + INK + '"/><ellipse class="k-eye" cx="148" cy="98" rx="7.5" ry="9.5" fill="' + INK + '"/>',
    '<circle class="k-eye" cx="94.6" cy="94" r="2.5" fill="#fff"/><circle class="k-eye" cx="150.6" cy="94" r="2.5" fill="#fff"/></g>',
    '<g class="k-happy" fill="none" stroke="' + INK + '" stroke-width="4.2" stroke-linecap="round"><path d="M83 102q9-12 18 0"/><path d="M139 102q9-12 18 0"/></g>',
    '<path d="M113 123q7-5 14 0-2 7-7 8.5-5-1.5-7-8.5Z" fill="' + INK + '"/>',
    '<path class="k-smile" d="M120 131.5v3M120 134.5q-6 6-12 1.5M120 134.5q6 6 12 1.5" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path class="k-open" d="M110 133q10 3 20 0 0 11-10 11t-10-11Z" fill="' + INK + '"/>',
    '</g></svg>',
  ].join('');
  BS.kikoSvg = () => svg;
  /** An element with Kiko in it. size in px. pose: idle | cheer | nod | think */
  BS.kiko = function (size, pose) {
    const d = document.createElement('div');
    d.className = 'kiko k-' + (pose || 'idle');
    d.style.width = d.style.height = (size || 160) + 'px';
    d.innerHTML = svg;
    return d;
  };
  BS.kikoPose = function (el, pose, ms) {
    if (!el) return;
    el.classList.remove('k-idle', 'k-cheer', 'k-nod', 'k-think'); void el.offsetWidth;
    el.classList.add('k-' + pose);
    if (ms) setTimeout(() => { if (el.isConnected) { el.classList.remove('k-' + pose); el.classList.add('k-idle'); } }, ms);
  };
  // one blink timer for every Kiko on the page
  setInterval(() => {
    document.querySelectorAll('.kiko').forEach((k, i) => {
      if (document.hidden || Math.random() > 0.55) return;
      k.classList.add('blink'); setTimeout(() => k.classList.remove('blink'), 130 + i * 0);
    });
  }, 2600);
})();
