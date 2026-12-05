/* The Android alert tone: a LOUDER version of the "Forget Me Not" recording (CC0, Kistol, OpenGameArt) used by the web alert.
 *   node tools/make-alert-tone.cjs            (needs ffmpeg with libvorbis on PATH)
 * Chain: cut the lows a phone speaker cannot play -> a little presence -> gentle compression -> gain into a look-ahead limiter
 * (ceiling below 0 dBFS, so nothing clips). The fading last second is trimmed so the loop comes round quickly; OGG loops without a gap. */
const { execFileSync, spawnSync } = require('child_process'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'docs', 'audio', 'forget-me-not.mp3');
const OUT = path.join(ROOT, 'native', 'android', 'app', 'src', 'main', 'res', 'raw', 'forget_me_not_alert.ogg');
const CHAIN = [
  'atrim=0:23.15', 'highpass=f=170', 'equalizer=f=2600:t=q:w=1.0:g=4', 'equalizer=f=1100:t=q:w=1.2:g=2',
  'volume=8dB', 'acompressor=threshold=-18dB:ratio=3:attack=20:release=250:knee=6',
  'volume=9dB', 'alimiter=limit=0.79:attack=7:release=120:level=false',
  'afade=t=in:d=0.03', 'afade=t=out:st=22.85:d=0.3',
].join(',');
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', SRC, '-af', CHAIN, '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '4', OUT]);

function measure(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const sum = r.slice(r.lastIndexOf('Summary:'));
  return { lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)[1]) };
}
const a = measure(SRC), b = measure(OUT);
console.log('original  ', a.lufs, 'LUFS, true peak', a.peak, 'dBFS');
console.log('alert tone', b.lufs, 'LUFS, true peak', b.peak, 'dBFS  (' + (b.lufs - a.lufs).toFixed(1) + ' LU louder)');
if (!(b.lufs - a.lufs >= 6 && b.peak <= -0.5)) { console.error('FAIL: not loud enough, or too close to clipping'); process.exit(1); }
