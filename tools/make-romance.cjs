// Original romantic tone sketches (synthesised, no samples, no third-party material).
// Usage: node tools/make-romance.cjs <outDir>   -> writes romance-a-musicbox.wav, romance-b-piano.wav, romance-c-harp.wav
// Everything here (melodies + sound design) is original work for this project.
const fs = require('fs'), path = require('path');
const SR = 44100;
const out = process.argv[2] || '.';
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function wav(name, f32) {
  const n = f32.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(f32[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(path.join(out, name), b);
}

// Schroeder reverb (4 combs + 2 allpass), mono
function reverb(x, mix, size) {
  const combs = [1557, 1617, 1491, 1422].map(d => Math.round(d * size)), aps = [225, 556];
  const y = new Float32Array(x.length);
  for (const d of combs) {
    const buf = new Float32Array(d); let p = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i] + buf[p] * 0.82; y[i] += buf[p] * 0.25; buf[p] = v; p = (p + 1) % d; }
  }
  for (const d of aps) {
    const buf = new Float32Array(d); let p = 0;
    for (let i = 0; i < y.length; i++) { const bv = buf[p], v = y[i] + bv * 0.5; y[i] = bv - y[i] * 0.5; buf[p] = v; p = (p + 1) % d; }
  }
  const o = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) o[i] = x[i] * (1 - mix) + y[i] * mix * 2.2;
  return o;
}
function finish(x, secs) {
  const n = Math.round(secs * SR), o = new Float32Array(n);
  let pk = 0; for (let i = 0; i < n; i++) { o[i] = x[i] || 0; pk = Math.max(pk, Math.abs(o[i])); }
  const g = 0.85 / (pk || 1), fi = Math.round(0.05 * SR), fo = Math.round(1.6 * SR);
  for (let i = 0; i < n; i++) { let f = 1; if (i < fi) f = i / fi; if (i > n - fo) f = Math.max(0, (n - i) / fo); o[i] *= g * f; }
  return o;
}
const add = (buf, start, sig) => { const s = Math.round(start * SR); for (let i = 0; i < sig.length && s + i < buf.length; i++) buf[s + i] += sig[i]; };

// ---- voices ----
function bell(m, dur, vel) { // music-box comb tone: a few metallic partials, quick decay
  const f = mtof(m), n = Math.round(dur * SR), o = new Float32Array(n);
  const parts = [[1, 1, 1.9], [2.005, .33, 1.0], [3.99, .17, .55], [5.97, .08, .3], [8.1, .04, .18]];
  for (const [r, a, tau] of parts) for (let i = 0; i < n; i++) { const t = i / SR; o[i] += a * Math.sin(2 * Math.PI * f * r * t) * Math.exp(-t / tau); }
  const at = Math.round(0.002 * SR); for (let i = 0; i < at; i++) o[i] *= i / at;
  return o.map(v => v * vel * 0.5);
}
function piano(m, dur, vel) { // additive hammer-and-string tone with slight inharmonicity and a soft hammer thump
  const f = mtof(m), n = Math.round(dur * SR), o = new Float32Array(n), B = 0.0002;
  for (let k = 1; k <= 9; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 9000) break;
    const a = 1 / Math.pow(k, 1.25), tau = 2.6 / (0.55 + k * 0.5) * (m < 55 ? 1.5 : 1);
    for (let i = 0; i < n; i++) { const t = i / SR; o[i] += a * Math.sin(2 * Math.PI * fk * t + k) * Math.exp(-t / tau); }
  }
  let seed = Math.floor(f * 7);
  for (let i = 0; i < Math.round(0.012 * SR); i++) { seed = (seed * 1664525 + 1013904223) >>> 0; o[i] += ((seed / 4294967296) - 0.5) * 0.25 * Math.exp(-i / (0.003 * SR)); }
  const at = Math.round(0.004 * SR), rl = Math.round(0.25 * SR);
  for (let i = 0; i < at; i++) o[i] *= i / at;
  for (let i = 0; i < rl && i < n; i++) o[n - 1 - i] *= i / rl;
  return o.map(v => v * vel * 0.4);
}
function harp(m, dur, vel) { // Karplus-Strong pluck, softened
  const f = mtof(m), d = Math.max(2, Math.round(SR / f)), n = Math.round(dur * SR), o = new Float32Array(n), buf = new Float32Array(d);
  let seed = m * 977; for (let i = 0; i < d; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; buf[i] = (seed / 4294967296) * 2 - 1; }
  for (let i = 1; i < d; i++) buf[i] = (buf[i] + buf[i - 1]) * 0.5; // pre-smooth: rounder attack
  let p = 0;
  for (let i = 0; i < n; i++) { const a = buf[p], b = buf[(p + 1) % d]; o[i] = a; buf[p] = (a + b) * 0.5 * 0.9985; p = (p + 1) % d; }
  const rl = Math.round(0.3 * SR); for (let i = 0; i < rl && i < n; i++) o[n - 1 - i] *= i / rl;
  return o.map(v => v * vel * 0.9);
}
function pad(ms, dur, vel) { // warm pad: detuned triangles, slow swell
  const n = Math.round(dur * SR), o = new Float32Array(n);
  for (const m of ms) for (const dt of [-0.07, 0, 0.07]) {
    const f = mtof(m + dt);
    for (let i = 0; i < n; i++) { const ph = (f * i / SR) % 1; o[i] += (4 * Math.abs(ph - 0.5) - 1) * 0.5; }
  }
  const at = Math.round(1.1 * SR), rl = Math.round(1.4 * SR);
  for (let i = 0; i < n; i++) { let e = 1; if (i < at) e = i / at; if (i > n - rl) e = Math.min(e, (n - i) / rl); o[i] *= e * vel * 0.045; }
  // gentle low-pass
  let y = 0; for (let i = 0; i < n; i++) { y += (o[i] - y) * 0.09; o[i] = y; }
  return o;
}

// ---- A: music-box lullaby, 3/4, C major ----
function trackA() {
  const beat = 0.6, T = 24, buf = new Float32Array(Math.round((T + 4) * SR));
  const mel = [[76, 1], [79, 1], [84, 1], [81, 1.5], [79, .5], [76, 1], [77, 1], [81, 1], [84, 1], [83, 2], [79, 1],
    [76, 1], [79, 1], [84, 1], [83, 1.5], [81, .5], [79, 1], [81, 1], [79, .5], [77, .5], [76, 1], [74, 1], [77, 1], [79, 1],
    [84, 1], [83, .5], [81, .5], [76, 1], [77, 1], [81, 1], [84, 1], [83, 1.5], [86, .5], [83, 1], [84, 3]];
  let t = 0; for (const [m, d] of mel) { add(buf, t * beat, bell(m, 3.2, 0.95)); t += d; }
  const chords = [[48, 0, 4, 7], [45, 0, 3, 7], [53, 0, 4, 7], [55, 0, 4, 7], [48, 0, 4, 7], [52, 0, 3, 7], [53, 0, 4, 7], [55, 0, 4, 7], [45, 0, 3, 7], [53, 0, 4, 7], [55, 0, 4, 7], [48, 0, 4, 7]];
  chords.forEach((c, b) => { const s = b * 3 * beat; add(buf, s, bell(c[0], 2.4, 0.55)); add(buf, s + beat, bell(c[0] + 12 + c[3], 1.8, 0.4)); add(buf, s + 2 * beat, bell(c[0] + 12 + c[2], 1.8, 0.4)); });
  return finish(reverb(buf, 0.22, 1.0), T);
}
// ---- B: soft piano ballad, 4/4, F major ----
function trackB() {
  const beat = 0.84, T = 25, buf = new Float32Array(Math.round((T + 4) * SR));
  const mel = [[72, 1], [77, 1.5], [76, .5], [77, 1], [76, 1], [79, 1.5], [77, .5], [76, 1], [74, 1], [77, 1.5], [76, .5], [74, 1], [74, 1], [77, 1], [74, 2],
    [72, 1], [77, 1.5], [79, .5], [81, 1], [79, 1], [77, 1], [76, 1], [74, 1], [72, 1], [77, 3]];
  let t = 0; for (const [m, d] of mel) { add(buf, t * beat, piano(m, d * beat + 1.8, 0.95)); t += d; }
  const bars = [[41, 4], [36, 4], [38, 3], [34, 4], [41, 4], [43, 3], [41, 4]]; // [root MIDI, third interval]
  bars.forEach(([r, th], b) => {
    const shape = [0, 7, 12, 12 + th, 12, 7, 12, 12 + th];
    for (let e = 0; e < 8; e++) { const m = r + shape[e]; add(buf, b * 4 * beat + e * beat / 2, piano(Math.min(m, 67), 1.6, 0.42)); }
    if (b === 5) add(buf, b * 4 * beat + 2 * beat, piano(36, 2.5, 0.35)); // C under the second half of bar 6
  });
  return finish(reverb(buf, 0.3, 1.25), T);
}
// ---- C: harp + pad, D major ----
function trackC() {
  const T = 24, buf = new Float32Array(Math.round((T + 4) * SR)), step = 1 / 3;
  const ch = [[38, [0, 7, 11, 14, 16, 19]], [35, [0, 7, 10, 14, 15, 19]], [43, [0, 7, 11, 14, 16, 19]], [45, [0, 7, 12, 16, 19, 21]], [38, [0, 7, 11, 14, 16, 19]], [45, [0, 7, 12, 16, 19, 24]]]; // maj7 / min7 voicings
  const pads = [[50, 54, 57, 61], [47, 50, 54, 57], [55, 59, 62, 66], [57, 61, 64, 67], [50, 54, 57, 61], [57, 61, 64, 69]];
  ch.forEach(([r, iv], b) => {
    const s = b * 4;
    const seq = [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5]; // up and gently back
    seq.forEach((k, i) => { const m = r + 12 + iv[k]; add(buf, s + i * step, harp(m, 3.2, i % 3 === 2 ? 0.95 : 0.7)); });
    add(buf, s, pad(pads[b], 4.6, 1));
  });
  return finish(reverb(buf, 0.35, 1.5), T);
}

fs.mkdirSync(out, { recursive: true });
wav('romance-a-musicbox.wav', trackA());
wav('romance-b-piano.wav', trackB());
wav('romance-c-harp.wav', trackC());
console.log('written to', out);
