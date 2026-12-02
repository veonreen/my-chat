// Makes the "sky chime" for the sky-event alert (our own synthesis: no copyright). 4 s seamless loop, mono 44.1 kHz.
// Usage: node tools/make-chime.cjs <out.wav>
// An ALARM chime, not a phone ringtone: slow glassy bell strikes that ring out (long tails), a rising cascade, a quiet gap,
// then a falling answer and a full chord. The app ramps the VOLUME up over 10 s; the file itself is mastered loud (peak -0.5 dB).
const fs = require('fs');
const out = process.argv[2];
if (!out) { console.error('usage: node tools/make-chime.cjs <out.wav>'); process.exit(2); }
const SR = 44100, LOOP = 4.0, N = Math.floor(SR * LOOP);
const buf = new Float64Array(N);

// one glassy bell strike at t0, frequency f, level g; the tail wraps around the loop end (seamless)
function bell(t0, f, g, len = 2.6) {
  const ratios = [1, 2.0, 3.01, 4.16, 6.2], amps = [1, 0.42, 0.26, 0.14, 0.06], decay = [1.5, 2.2, 3.2, 5.0, 8.0];
  const n = Math.floor(len * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR; let v = 0;
    for (let k = 0; k < ratios.length; k++) v += amps[k] * Math.sin(2 * Math.PI * f * ratios[k] * t) * Math.exp(-t * decay[k]);
    v += 0.55 * Math.sin(2 * Math.PI * (f / 2) * t) * Math.exp(-t * 1.9);                // warm body one octave below
    const attack = Math.min(1, t / 0.005);
    buf[(Math.floor(t0 * SR) + i) % N] += g * v * attack;
  }
}
const C5 = 523.25, G5 = 783.99, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51, G6 = 1567.98, A6 = 1760.0, C7 = 2093.0;
// 1: rising cascade (like a meteor trail of light), each note rings on
[C6, E6, G6, C7].forEach((f, i) => bell(0.0 + i * 0.42, f, i === 3 ? 1.0 : 0.8));
bell(0.0, C5, 0.9);                                                                      // low anchor strike
// 2: falling answer + full chord
[A6, G6, E6, D6].forEach((f, i) => bell(2.0 + i * 0.30, f, 0.7));
bell(3.05, C5, 0.9); bell(3.05, G5, 0.7); bell(3.05, C6, 0.8); bell(3.05, E6, 0.6);

let peak = 0; for (let i = 0; i < N; i++) { buf[i] = Math.tanh(buf[i] * 0.85); peak = Math.max(peak, Math.abs(buf[i])); }
const gain = 0.944 / peak;
const pcm = Buffer.alloc(N * 2);
for (let i = 0; i < N; i++) pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(buf[i] * gain * 32767))), i * 2);
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write('WAVE', 8); hdr.write('fmt ', 12);
hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 2, 28); hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
hdr.write('data', 36); hdr.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(out, Buffer.concat([hdr, pcm]));
let sq = 0; for (let i = 0; i < N; i++) sq += (buf[i] * gain) ** 2;
console.log(`wrote ${out}: ${LOOP}s, ${(pcm.length / 1024).toFixed(0)} KB, peak -0.5 dB, RMS ${(20 * Math.log10(Math.sqrt(sq / N))).toFixed(1)} dBFS`);
