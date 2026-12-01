// Makes the "star" wake-up tone (our own synthesis: no copyright). 4 s seamless loop, mono 44.1 kHz.
// Usage: node tools/make-ringtone.cjs <out.wav>
// A bright bell phrase (rising arpeggio, then three strong chime strikes). The app ramps the VOLUME up over 10 s,
// so the file itself is mastered loud and clear (peak ~ -0.5 dB).
const fs = require('fs');
const out = process.argv[2];
if (!out) { console.error('usage: node tools/make-ringtone.cjs <out.wav>'); process.exit(2); }
const SR = 44100, LOOP = 4.0, N = Math.floor(SR * LOOP);
const buf = new Float64Array(N);

// one bell strike at time t0 (seconds), frequency f, level g; its tail wraps around the loop end (seamless)
function bell(t0, f, g, len = 1.9) {
  const ratios = [1, 2.0, 2.76, 5.4, 8.93], amps = [1, 0.55, 0.38, 0.16, 0.08], decay = [2.4, 3.2, 4.2, 7, 11];
  const n = Math.floor(len * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR; let v = 0;
    for (let k = 0; k < ratios.length; k++) v += amps[k] * Math.sin(2 * Math.PI * f * ratios[k] * t) * Math.exp(-t * decay[k]);
    v += 0.5 * Math.sin(2 * Math.PI * (f / 2) * t) * Math.exp(-t * 3.0);                 // body one octave below
    const attack = Math.min(1, t / 0.004);                                                // 4 ms: no click, still sharp
    const idx = (Math.floor(t0 * SR) + i) % N;
    buf[idx] += g * v * attack;
  }
}
const E5 = 659.25, G5 = 783.99, A5 = 880.0, B5 = 987.77, D6 = 1174.66, E6 = 1318.51;
// rising then falling arpeggio, 8 notes x 0.22 s
[E5, G5, A5, B5, D6, B5, A5, G5].forEach((f, i) => bell(0.0 + i * 0.22, f, 0.9));
// three strong chime strikes (E major-ish triad stack)
for (let s = 0; s < 3; s++) { const t0 = 2.0 + s * 0.55; bell(t0, E5, 1.0); bell(t0, B5, 0.8); bell(t0, E6, 0.7); }

// master: soft-clip for loudness, normalise to -0.5 dB
let peak = 0; for (let i = 0; i < N; i++) { buf[i] = Math.tanh(buf[i] * 0.9); peak = Math.max(peak, Math.abs(buf[i])); }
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
