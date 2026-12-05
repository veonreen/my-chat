/* The real Android alert on a virtual phone (emulator, stock Android): full screen over the lock screen, ALARM stream, the volume
 * ramp, giving the volume back (Later / Play / timeout / app killed / force-stopped), the permissions that matter.
 * The virtual phone is taken OFFLINE first, so nothing here ever reaches the live server. It does not stand in for realme / OnePlus
 * firmware, and Google push cannot be tested on it: the alert service is started directly (needs an emulator image with `adb root`).
 *   ADB=D:/Android/sdk/platform-tools/adb.exe APK=release/BrainSkillz-7.2.1.apk [OLD_APK=release/BrainSkillz-7.2.0.apk] node tools/android-test/alert.cjs */
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const ADB = process.env.ADB || 'D:/Android/sdk/platform-tools/adb.exe';
const SERIAL = process.env.SERIAL || 'emulator-5554';
if (!/^emulator-\d+$/.test(SERIAL)) { console.error('This test only runs on an emulator (it changes the lock screen and kills the app).'); process.exit(2); }
const ROOT = path.join(__dirname, '..', '..');
const APK = path.resolve(ROOT, process.env.APK || 'release/BrainSkillz-7.2.1.apk');
const OLD = process.env.OLD_APK ? path.resolve(ROOT, process.env.OLD_APK) : '';
const OUT = process.env.SHOTS || path.join(os.tmpdir(), 'bs-alert-shots');
fs.mkdirSync(OUT, { recursive: true });
const APP = 'com.galaxyrelax.app', ALARM = 4, MUSIC = 3, PIN = '1234';

const adb = (...a) => execFileSync(ADB, ['-s', SERIAL, ...a], { encoding: 'utf8', maxBuffer: 32e6, stdio: ['ignore', 'pipe', 'pipe'] });
const sh = (cmd) => { try { return adb('shell', cmd); } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const t = (n, c, x) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', n, c ? '' : JSON.stringify(x ?? '').slice(0, 400)); };
const note = (s) => console.log('  ....', s);

const vol = (stream) => Number((/volume is (\d+)/.exec(sh(`cmd media_session volume --stream ${stream} --get`)) || [0, -1])[1]);
const volMax = (stream) => Number((/in range \[\d+\.\.(\d+)\]/.exec(sh(`cmd media_session volume --stream ${stream} --get`)) || [0, -1])[1]);
const setVol = (stream, v) => sh(`cmd media_session volume --stream ${stream} --set ${v}`);
const focus = () => (/mCurrentFocus=.*?\s([^\s}]+)\}/.exec(sh('dumpsys window | grep mCurrentFocus')) || [0, ''])[1];
const ringScreenUp = () => /RingActivity/.test(sh('dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity:"'));
const locked = () => /mKeyguardShowing=true|isKeyguardShowing=true|KeyguardShowing=true/i.test(sh('dumpsys window policy | grep -i -E "showing|keyguard"; dumpsys activity activities | grep -i mKeyguardShowing'));
const awake = () => /mWakefulness=Awake/.test(sh('dumpsys power | grep mWakefulness='));
const serviceUp = () => /RingService/.test(sh(`dumpsys activity services ${APP} | grep ServiceRecord`));
const uid = () => (/userId=(\d+)|appId=(\d+)/.exec(sh(`dumpsys package ${APP} | grep -E "userId=|appId="`)) || []).slice(1).find(Boolean);
const players = () => sh('dumpsys audio').split('\n').filter((l) => l.includes('AudioPlaybackConfiguration') && l.includes(`u/pid:${uid()}/`) && /state:started/.test(l));
const notifications = () => { const d = sh('dumpsys notification --noredact'); return d.split(/(?=NotificationRecord\()/).filter((b) => b.startsWith('NotificationRecord(') && b.includes('pkg=' + APP)); };
const channels = () => [...sh('dumpsys notification --noredact').matchAll(/NotificationChannel\{mId='([^']+)'[^}]*?mImportance=(\d+)[^}]*?mDeleted=(\w+)/g)].map((m) => ({ id: m[1], imp: Number(m[2]), deleted: m[3] === 'true' }));
const shot = (name) => fs.writeFileSync(path.join(OUT, name + '.png'), execFileSync(ADB, ['-s', SERIAL, 'exec-out', 'screencap', '-p'], { maxBuffer: 32e6 }));
const sleepPhone = async () => { sh('input keyevent 223'); await sleep(1500); };
const unlock = async () => { sh('input keyevent 224'); await sleep(600); sh('wm dismiss-keyguard'); await sleep(900); if (locked()) { sh(`input text ${PIN}`); sh('input keyevent 66'); await sleep(1200); } sh('input keyevent 3'); await sleep(900); };
const ring = (id) => sh(`am start-foreground-service -n ${APP}/.RingService -a ${APP}.RING_START --es id ${id}`);
const stopAll = async () => { sh(`am force-stop ${APP}`); await sleep(500); };
const openApp = () => sh(`am start -n ${APP}/.MainActivity`);
async function tapText(text) {
  for (let i = 0; i < 4; i++) {
    sh('uiautomator dump /sdcard/u.xml');
    const m = new RegExp(`text="${text}"[^>]*?bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i').exec(sh('cat /sdcard/u.xml'));      // banners print PLAY
    if (m) { sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); return true; }
    await sleep(700);
  }
  return false;
}
async function until(fn, ms) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await sleep(400); } return fn(); }

(async () => {
  adb('wait-for-device');
  await until(() => sh('getprop sys.boot_completed').trim() === '1', 300000);
  adb('root'); await sleep(2500); adb('wait-for-device');
  sh('svc wifi disable'); sh('svc data disable'); sh('cmd connectivity airplane-mode enable');
  note(`virtual phone: Android ${sh('getprop ro.build.version.release').trim()} (API ${sh('getprop ro.build.version.sdk').trim()}), offline`);
  sh('settings put system screen_off_timeout 120000'); sh('settings put global stay_on_while_plugged_in 0');
  sh(`locksettings set-pin ${PIN}`);
  try { adb('uninstall', APP); } catch (e) { /* not installed */ }

  if (OLD) {
    adb('install', '-g', OLD); openApp(); await sleep(5000);
    t('Old app installed (it made the old alert channel)', channels().some((c) => c.id === 'challenge_v1' && !c.deleted), channels());
    adb('install', '-r', '-g', APK);
    t('New APK installs over the old one (same signing key)', /versionCode=7210/.test(sh(`dumpsys package ${APP} | grep versionCode`)));
  } else {
    adb('install', '-g', APK);
  }
  await unlock(); openApp(); await sleep(6000);
  const ch = channels();
  t('New channel "challenge_alerts_v2" with HIGH importance', ch.some((c) => c.id === 'challenge_alerts_v2' && c.imp === 4 && !c.deleted), ch);
  t('Old channels are gone', !ch.some((c) => ['challenge_v1', 'sky_v1'].includes(c.id) && !c.deleted), ch);
  note('full-screen permission right after a fresh install: ' + sh(`appops get ${APP} USE_FULL_SCREEN_INTENT`).trim());
  const max = volMax(ALARM), start = Math.ceil(max * 0.3);

  // ---------- 1) locked, screen off ----------
  console.log('Locked phone, screen off, alarm volume at its lowest');
  sh('input keyevent 3'); await sleep(500); await stopAll(); setVol(ALARM, 1); setVol(MUSIC, 2); const music = vol(MUSIC);
  await sleepPhone();
  t('before: screen off', !awake());
  const t0 = Date.now(); ring('t1');
  t('the full alert screen comes up', await until(ringScreenUp, 6000), focus());
  t('the screen is switched on', await until(awake, 4000));
  t('the phone is still locked (the lock is not removed just by the alert)', locked());
  await sleep(600); shot('1-full-screen-on-lock');
  const n = notifications().find((b) => b.includes('challenge_alerts_v2')) || '';
  t('notification: alarm category, full-screen intent, public on the lock screen', /category=alarm/.test(n) && /fullscreenIntent=PendingIntent/.test(n) && /vis=PUBLIC/.test(n), n.slice(0, 600));
  const pl = players();
  t('exactly one sound is playing, declared as ALARM + SONIFICATION', pl.length === 1 && /usage=USAGE_ALARM/.test(pl[0]) && /content=CONTENT_TYPE_SONIFICATION/.test(pl[0]), pl);
  const samples = [];
  while (Date.now() - t0 < 23000) { samples.push([Math.round((Date.now() - t0) / 100) / 10, vol(ALARM)]); await sleep(1500); }
  note(`alarm volume over time (max ${max}): ` + samples.map(([s, v]) => `${s}s=${v}`).join(' '));
  t(`starts at 30 % (${start}/${max}), not at the old level 1`, samples[0][1] >= start && samples[0][1] <= start + 1, samples);
  t('only goes up', samples.every((s, i) => !i || s[1] >= samples[i - 1][1]), samples);
  t('not yet full at 10 s', samples.filter(([s]) => s < 10).every(([, v]) => v < max), samples);
  t('100 % by about 20 s', vol(ALARM) === max, vol(ALARM));
  t('media volume is not touched', vol(MUSIC) === music, [music, vol(MUSIC)]);
  t('"Later" is on the screen and works', await tapText('Later'));
  await sleep(1800);
  t('Later: sound stopped, service gone, alert screen closed', players().length === 0 && !serviceUp() && !ringScreenUp(), [players(), focus()]);
  t('Later: the owner\'s alarm volume is back (1)', vol(ALARM) === 1, vol(ALARM));
  t('Later: still locked', (await sleepPhone(), sh('input keyevent 224'), await sleep(800), locked()));

  // ---------- 2) Play ----------
  console.log('Play');
  setVol(ALARM, max); await sleepPhone(); ring('t2'); await until(ringScreenUp, 6000); await sleep(1500);
  t('a phone already at full alarm volume stays at full', vol(ALARM) === max);
  setVol(ALARM, max);
  await tapText('Play'); await sleep(2000); shot('2-after-play-pin');
  t('Play: sound stops at once', players().length === 0 && !serviceUp(), players());
  t('Play: only now the phone asks to be unlocked', locked());
  sh(`input text ${PIN}`); sh('input keyevent 66'); await sleep(3000);
  t('after the PIN the app opens', /MainActivity/.test(sh('dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity:"')), focus());

  console.log('Play on the banner while the phone is in use');
  await unlock(); await stopAll(); sh(`appops set ${APP} SYSTEM_ALERT_WINDOW deny`); setVol(ALARM, 1); ring('t2b'); await sleep(2500);
  sh('cmd statusbar expand-notifications'); await sleep(1500);
  t('the banner / notification has "Play"', await tapText('Play'));
  t('...it stops the alert and opens the app', await until(() => /MainActivity/.test(sh('dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity:"')) && !serviceUp(), 8000), focus());
  t('...volume back', vol(ALARM) === 1, vol(ALARM));

  // ---------- 3) nobody answers ----------
  console.log('Nobody answers (45 s)');
  sh('input keyevent 3'); await sleep(500); openApp(); await sleep(2500); await stopAll();      // an app start settles any volume still owed
  setVol(ALARM, 2); await sleepPhone(); ring('t3'); await sleep(8000);
  t('ringing', serviceUp() && vol(ALARM) > 2, vol(ALARM));
  await sleep(40000);
  t('timeout: stopped by itself, volume back (2)', !serviceUp() && vol(ALARM) === 2 && players().length === 0, [serviceUp(), vol(ALARM)]);
  t('timeout: the quiet "ended" note is left', notifications().some((b) => /just ended/.test(b)));

  // ---------- 4) the app is killed in the middle ----------
  console.log('App process killed during the alert');
  await unlock(); await stopAll(); setVol(ALARM, 1); await sleepPhone(); ring('t4'); await sleep(9000);
  const raised = vol(ALARM), pid = sh(`pidof ${APP}`).trim();
  sh(`kill -9 ${pid}`); const killed = Date.now();
  t('killed while loud', raised > start - 1 && raised > 1 && !!pid, [raised, pid]);
  const back = await until(() => vol(ALARM) === 1, 25000);
  t('the watchdog gives the volume back (1) by itself', back, vol(ALARM));
  note(`restored ${Math.round((Date.now() - killed) / 1000)} s after the kill`);
  console.log('App force-stopped during the alert');
  await unlock(); await stopAll(); setVol(ALARM, 1); ring('t5'); await sleep(7000);
  sh(`am force-stop ${APP}`); await sleep(1500);
  note('volume right after a force-stop (Android cancels our watchdog too): ' + vol(ALARM));
  openApp();
  t('...it is given back the next time the app starts', await until(() => vol(ALARM) === 1, 10000), vol(ALARM));

  // ---------- 5) a second alert replaces the first ----------
  console.log('A newer alert while one is ringing');
  await unlock(); await stopAll(); setVol(ALARM, 1); await sleepPhone(); ring('a1'); await until(ringScreenUp, 6000); await sleep(1000); ring('a2'); await sleep(1500);
  t('still one sound', players().length === 1, players());
  await tapText('Later'); await sleep(1800);
  t('one "Later" ends it and the volume is the original one', !serviceUp() && vol(ALARM) === 1, [serviceUp(), vol(ALARM)]);

  // ---------- 6) "Test on lock screen" ----------
  console.log('Test on lock screen (delayed)');
  await unlock(); await stopAll(); openApp(); await sleep(2500);
  sh(`am start-foreground-service -n ${APP}/.RingService -a ${APP}.RING_TEST_LATER --ei seconds 8`); await sleepPhone();
  t('waiting quietly first', serviceUp() && players().length === 0 && !awake(), [serviceUp(), players().length, awake()]);
  t('then the full alert comes up on the locked phone', await until(() => ringScreenUp() && players().length === 1, 14000), focus());
  t('the "in 8 seconds" note is gone', !notifications().some((b) => /Test alert in/.test(b)));
  await tapText('Later'); await sleep(1500);

  // ---------- 7) what the permissions change ----------
  console.log('Permissions');
  await unlock(); await stopAll(); sh(`appops set --uid ${APP} USE_FULL_SCREEN_INTENT deny`); await sleepPhone(); ring('p1'); await sleep(5000);
  t('full-screen NOT allowed: no full screen (only the notification) but it still sounds', !ringScreenUp() && players().length === 1, focus());
  sh(`appops set --uid ${APP} USE_FULL_SCREEN_INTENT allow`); await stopAll(); await unlock();
  sh(`appops set ${APP} SYSTEM_ALERT_WINDOW deny`); ring('p2'); await sleep(4000);
  t('phone in use, app closed, no pop-up permission: Android shows only a banner', !ringScreenUp() && players().length === 1, focus());
  shot('7-banner-while-in-use');
  await stopAll(); await unlock(); sh(`appops set ${APP} SYSTEM_ALERT_WINDOW allow`); ring('p3');
  t('with "pop-up over other apps": full screen even while the phone is in use', await until(ringScreenUp, 6000), focus());
  shot('7-popup-while-in-use');
  sh(`appops set ${APP} SYSTEM_ALERT_WINDOW deny`); await stopAll(); await unlock(); openApp(); await sleep(3000); ring('p4');
  t('app open on screen: full screen without any extra permission', await until(ringScreenUp, 6000), focus());
  await stopAll();
  console.log('Do Not Disturb (priority only)');
  await unlock(); setVol(ALARM, 1); sh('cmd notification set_dnd priority'); await sleepPhone(); ring('d1');
  t('Do Not Disturb: the alert still takes the screen and sounds', await until(() => ringScreenUp() && players().length === 1, 7000), focus());
  await tapText('Later'); await sleep(1500); sh('cmd notification set_dnd off');
  t('...volume back', vol(ALARM) === 1, vol(ALARM));

  const crash = sh('logcat -d -b crash').split('\n').filter((l) => l.includes(APP));
  t('no crashes of the app in the whole run', crash.length === 0, crash.slice(0, 5));
  fs.writeFileSync(path.join(OUT, 'bsalert.log'), sh('logcat -d -s BsAlert'));
  sh(`locksettings clear --old ${PIN}`);
  console.log(`\nandroid alert: ${pass} passed, ${fail} failed. Pictures + log: ${OUT}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
