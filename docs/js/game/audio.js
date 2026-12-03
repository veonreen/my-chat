/* BrainSkillz: sound. Short effects are synthesised (soft, nothing sharp); the music is a CC0 piano recording ("Snowfall", Kistol,
 * OpenGameArt, CC0) played very quietly. Music and effects have their own switches (Settings). Haptics are separate too. */
(function () {
  const BS = (window.BS = window.BS || {});
  let ctx = null, master = null, noise = null, music = null, musicWant = false, musicVol = 0.13, fadeT = 0;
  const cfg = () => (BS.store ? BS.store.get().settings : { sfx: true, music: true, haptics: true });

  function unlock() {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      if (!master) { master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); }
    } catch (e) { /* no audio */ }
  }
  function tone(f0, f1, t0, dur, vol, type, att) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.85);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (att || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.04);
  }
  function bell(f, t0, vol, tau) {
    [[1, 1], [2.0, 0.28], [3.01, 0.1], [4.17, 0.04]].forEach(([m, a], k) => tone(f * m, f * m, t0, (tau || 1.1) * (1 - k * 0.2), vol * a, 'sine', 0.006));
  }
  function thud(t0) {
    tone(150, 62, t0, 0.2, 0.2, 'sine', 0.004);
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 320;
    g.gain.setValueAtTime(0.09, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + 0.12);
  }
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  function sfx(kind, i) {
    if (!cfg().sfx) return;
    unlock(); if (!ctx) return;
    const t = ctx.currentTime;
    try {
      if (kind === 'tap') tone(560, 420, t, 0.06, 0.07);
      else if (kind === 'button') tone(700, 560, t, 0.05, 0.05);
      else if (kind === 'good') { tone(520, 900, t, 0.11, 0.13); tone(1320, 1320, t + 0.045, 0.1, 0.05, 'triangle'); }
      else if (kind === 'bad') thud(t);
      else if (kind === 'star') bell(PENTA[Math.min(i | 0, 5)], t, 0.1, 1.2);
      else if (kind === 'win') { [0, 0.11, 0.22, 0.36].forEach((d, k) => bell([523.25, 659.25, 783.99, 1046.5][k], t + d, 0.09, 1.0)); }
      else if (kind === 'level') { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => bell(f, t + k * 0.1, 0.1, 1.4)); }
      else if (kind === 'chest') { thud(t); bell(880, t + 0.12, 0.09, 0.9); bell(1318.5, t + 0.22, 0.08, 1.0); }
      else if (kind === 'fail') { tone(330, 247, t, 0.28, 0.1, 'triangle', 0.02); tone(247, 196, t + 0.16, 0.34, 0.09, 'triangle', 0.02); }
      else if (kind === 'tick') tone(900, 900, t, 0.03, 0.035);
      else if (kind === 'swoosh') { tone(300, 800, t, 0.14, 0.05, 'sine', 0.03); }
      else if (kind === 'x') { tone(220, 110, t, 0.22, 0.13, 'sawtooth', 0.006); tone(165, 82, t + 0.09, 0.26, 0.1, 'square', 0.008); }
      else if (kind === 'pass') { tone(660, 660, t, 0.08, 0.09, 'triangle'); tone(990, 990, t + 0.07, 0.16, 0.09, 'triangle'); }
      else if (kind === 'dot') { const f = 392 * Math.pow(2, ((i | 0) % 12) / 12); tone(f, f, t, 0.14, 0.09, 'triangle'); }
    } catch (e) { /* ignore */ }
  }
  /** A game sound the player has to hear (sound and buzz games): plays even with effects switched off. */
  function note(freq, ms, type, vol) { unlock(); if (!ctx) return; try { tone(freq, freq, ctx.currentTime, (ms || 400) / 1000, vol || 0.16, type || 'sine', 0.02); } catch (e) { /* ignore */ } }
  function haptic(p) { if (!cfg().haptics) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } }

  // ---- music ----
  function ensureMusic() {
    if (music) return music;
    const dir = (document.currentScript && document.currentScript.src) || '';
    music = new Audio('audio/snowfall.mp3'); music.loop = true; music.preload = 'none'; music.volume = 0;
    return music;
  }
  function fadeTo(v, ms, then) {
    clearInterval(fadeT); const m = ensureMusic(), from = m.volume, t0 = performance.now();
    fadeT = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms); m.volume = Math.max(0, Math.min(1, from + (v - from) * k));
      if (k >= 1) { clearInterval(fadeT); if (then) then(); }
    }, 40);
  }
  function music_(on) {
    musicWant = !!on;
    if (typeof window === 'undefined') return;
    const should = musicWant && cfg().music && !document.hidden && !(BS.paused && BS.paused());
    const m = ensureMusic();
    if (should) { const p = m.play(); if (p && p.catch) p.catch(() => { /* needs a tap first */ }); fadeTo(musicVol, 1600); }
    else if (!m.paused) fadeTo(0, 500, () => { if (!(musicWant && cfg().music && !document.hidden)) m.pause(); });
  }
  document.addEventListener('visibilitychange', () => music_(musicWant));
  BS.audio = { unlock, sfx, note, haptic, music: music_, refresh: () => music_(musicWant), isMusicWanted: () => musicWant };
})();
