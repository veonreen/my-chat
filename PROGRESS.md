# PROGRESS (resume file) - Galaxy Relax v6.2.0

Updated after every step. If the session breaks: read this, continue at "NEXT".

## Earlier (done, deployed)
- Phase 2 Android shell (Capacitor 8, `native/`), 5.1.0 retention (1 h device clear, 3-day permanent delete, backups keep 3 days), 6.1.0 Ring + FCM (server fcm.js, tables fcm_tokens/rings, native ring service). Firebase project `galaxy-relax`; secrets ONLY in `D:\secrets\` and VPS `/docker/mychat/secrets` (read-only mount). Never in repo/chat/logs.

## v6.2.0 task (2 fixes) - 2026-12-02
### 1) Privacy bug: chat flashed ~1 s when reopening the app
- [x] Native (`MainActivity.java`): FLAG_SECURE (Recents black, no screenshots); native sky COVER view raised in onPause (and on cold start), after calling `window.__gxAway()` in the WebView; stays up on resume until the page calls plugin `GalaxyRing.coverOff({theme})`; safety timers 7 s cold / 2.5 s resume so it can never stick. Theme colour (light/dark) remembered in prefs.
- [x] Web (`docs/js/stealth.js`): `window.__gxAway` / `__gxBack` hooks; lock is synchronous on visibilitychange/pagehide/blur/freeze/pageshow(persisted); `coverOff()` only 2 animation frames AFTER the chat DOM is gone (never while chat is on screen unless a file-picker hold is active); also on cold start (login screen) after `load`.
- [x] Test `tools/ui-test/privacy.cjs`: 30/30 (same-task removal, 12 following frames without chat, cover only lifted after chat gone, screenshot differs from chat, hold for pickers, theme passed, cold start on sky).

### 2) Ring disguise (must not look like a phone call)
- [x] Android: no CallStyle/call words. Channel `sky_v1` "Sky events" (old `ring_v2` deleted on start), notification category ALARM + full-screen intent, title "Meteor shower is live! 🌠", text "Best viewing right now", actions Watch / Dismiss. Foreground service type mediaPlayback (permissions FOREGROUND_SERVICE_MEDIA_PLAYBACK; removed PHONE_CALL + MANAGE_OWN_CALLS). `RingActivity` = animated `MeteorView` (stars + meteors, drawn in code) + title/subtitle + gold "Watch" and glass "Dismiss" pills; no avatar/caller/green/red.
- [x] Tone: new alarm chime `res/raw/sky_chime.wav` (`tools/make-chime.cjs`; old star_ring.wav + make-ringtone.cjs removed); same loudness logic (alarm stream, 80 % boost + restore, 10 s ramp, 45 s, vibration). Web tone = same phrase.
- [x] Web/Windows: meteor overlay (CSS meteors + stars), Watch/Dismiss, SW push title "Meteor shower is live! 🌠" with Watch/Dismiss actions, missed note "🌠 A meteor shower just passed". Settings: "Sky event alerts", "Test sky alert". Sender side: meteor icon button, statuses Sent / Seen / Watching / Dismissed / Missed. Server error texts neutral.
- Internal names (`ring`, `ringack`, states ringing/answered/declined) unchanged on purpose (not visible to users).

### Tests (all before deploy)
- Server 8 suites: e2e 47, react 15, rekey 30, chpw 17, push 9, session 8, retention 32, ring 46 = 204/204.
- UI `tools/ui-test/ui5.cjs` 45/45 (incl. meteor screen, no call words in overlay/Settings). Privacy `privacy.cjs` 30/30.
- APK 6.2.0 built (versionCode 6200), signer SHA-256 0b5afc5e...cea8 = same as 6.0.0/6.1.0. `release/GalaxyRelax-6.2.0.apk`.

## Deploy status
- [x] commit b1fa881 (secret scan clean) - [x] VPS backup mychat-2026-12-02-0808 - [x] server rebuilt, mychat container only (FCM: on, healthy, data intact: 1152 msgs, 2 users; n8n/Evolution/Traefik untouched) - [x] web pushed: Pages serves 6.2.0 / galaxy-v10
- [x] APK: `release/GalaxyRelax-6.2.0.apk`

## NEXT (owner)
1. Install 6.2.0 over 6.1.0 on both phones (same signature). Open Settings -> Sky event alerts and redo the permission steps if asked.
2. Run the phone tests in README (privacy A1-A5, sky alert B1-B8).
3. Back up the keystore folder (`C:/Users/Aushikaya/galaxyrelax-keystore/`).

## Not verifiable here (needs real phones)
- Native cover/FLAG_SECURE on a real device (no emulator/phone here: Java compiled + packaged only), real FCM latency, OEM battery killers, Android 14 full-screen intent, loudness.
- If Settings does not show "Sky event alerts" in the app: native plugin bridge on the remote page failed (report back).

## Blockers
- none

## ROLLBACK to 6.2.0 (2026-12-02, owner's request)
- BrainSkillz 7.0.0 / 7.0.1 is kept intact on branch `brainskillz-v7` (pushed; includes its PROGRESS/README). main = exactly the 6.2.0 tree (commit 661a9aa) + SW cache renamed `galaxy-v11` (old `bs-v2` / `galaxy-v10` caches are deleted by the SW activate step).
- Server: 6.2.0 code rebuilt (mychat container only). The new game_* tables stay in the DB (unused, harmless).
- `release/BrainSkillz-7.0.0.apk` still exists locally (ignored by git). Phones with it installed keep the new native icon/alert screen until reinstalled: `release/GalaxyRelax-6.2.0.apk` has a LOWER versionCode (6200 < 7000), so it needs uninstall first, or build 6.2.0 sources with versionCode 7001.
- Rollback verified (2026-12-02): backup before = mychat-2026-12-02-1318; DB counts before/after = 2 users / 1152 messages; 4 game_* tables kept, unused. mychat container "Galaxy Relax v5.1" healthy, n8n/Evolution/Traefik untouched (uptime 6 weeks). Pages serves galaxy-v11 + Galaxy Relax title; game.css = 404.
- Tests on the 6.2.0 tree: server suites e2e 47, react 15, rekey 30, chpw 17, push 9, session 8, retention 32, ring 46 all pass; privacy.cjs 30/30; ui5.cjs 45/45 (with 150 s waits: the stock 40 s waits time out on this slow PC because of the software-rendered 3D sky; run it with longer waits).
- APK for rolling phones back: `release/GalaxyRelax-6.2.0-vc7001.apk` = 6.2.0 sources, versionCode 7001 (installs over BrainSkillz 7.0.0 without uninstall), label "Galaxy Relax", same keystore (signer 0b5afc5e...cea8). Only change vs 6.2.0: build.gradle versionCode 6200 -> 7001.
