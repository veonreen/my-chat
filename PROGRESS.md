# PROGRESS (resume file) - BrainSkillz v7.2.1 (branch brainskillz-v721, from main)

## v7.2.1 task: fix the Android wake-up alert (started 2026-12-04)
- [x] Louder: ALARM stream (USAGE_ALARM + SONIFICATION), alarm volume starts at the phone's level (min 30 %), 2 s steps to 100 % at 20 s, player gain 0.3 -> 1.0; owner's volume restored (Later/Play/timeout; app killed: exact-alarm watchdog; force-stop: next app start). Tone res/raw/forget_me_not_alert.ogg = 7.6 LU louder, true peak -1.7 dBFS (tools/make-alert-tone.cjs)
- [x] Full screen: new channel challenge_alerts_v2 (old challenge_v1 / sky_v1 deleted), alert screen over the lock; direct launch when the app is open or "pop-up over other apps" is allowed (optional); optional DND access
- [x] Status checklist (game Settings > Challenge alerts / Test challenge alert, and chat Settings), Fix buttons, realme/OnePlus steps, "Test on lock screen (10 s)"
- [x] Fixed a bug that 7.2.0 has too (seen on the emulator): Play on the lock screen, unlock, and the app did not open
- [x] Tests: RampPlanTest 3/3; bs7.cjs 143/143; tools/android-test/alert.cjs on an Android 16 emulator: 40 pass, 4 fail. The 4 come from the test script (banner prints "PLAY", script looked for "Play"; the still-ringing alert then spoiled the next timeout check; that timeout check passed in the run before). Script corrected but NOT re-run: the emulator was stopped for low PC memory
- [ ] Not verified anywhere: "Play" button on the banner (phone in use) on the 7.2.1 APK; realme/OnePlus screens; real Google push; real loudness
- Server unchanged: no server deploy. APK release/BrainSkillz-7.2.1.apk (7210 / 7.2.1, signer 0b5afc5e...)
- [x] Secret scan clean; commit 2caa92c on brainskillz-v721
- [x] WEB PUBLISHED 2026-12-05 with the owner's OK (secret scan again first): brainskillz-v721 pushed, main fast-forwarded 56a427e -> 9a04731, no force. Live checks: version 7.2.1, cache bs-v5, ring.js / ui.js / style.css equal to the commit, 42 offline cache files all 200, server health ok. A web-only rollback = new commit on main with the tree of 56a427e.
- [ ] NEXT (owner): phone tests from the final report (APK 7.2.1 on both phones)
- Test emulator (installed 2026-12-04): D:\Android\emulator, system image android-36 default, AVD D:\Android\avd\bs36

---

# PROGRESS (resume file) - BrainSkillz v7.2.0 (branch brainskillz-v72, from main)

Updated after every step. If the session breaks: read this, continue at "NEXT".
Rules: release (backup -> deploy mychat only -> push web -> APK) is approved by the owner for 7.2.0 ONLY if all tests pass. Never touch n8n/Evolution/Traefik. Secret scan before commit. design/ is gitignored (repo is PUBLIC); never put the redeem code in any file.

## v7.2.0 task: 4 changes (started 2026-12-04)
RELEASED 2026-12-04. The live server no longer deletes anything on a timer.
- [x] 1) Back button: new docs/js/nav.js (Capacitor App backButton + browser popstate); chat -> instant hide + mid-game; sub-screens stack; Home: toast, second Back within 2 s exits. Android needs APK 7200 (@capacitor/app).
- [x] 2) Controller button top-left in chat header; every hide path (button, back, shake, 3 s hold, app resume) -> BS.play.startMidway() "cover" session (saves nothing); mini-games have ahead() for part-way entry
- [x] 3) All auto-delete removed (server job, 1 h device clear, header note, "Earlier messages are safe" pill); backups keep 14 days. No message cache on the device was added (memory only). "Delete for everyone" now checkpoints the WAL.
- [x] 4) Login once per phone (sliding long-lived sessions, old midnight sessions upgraded at server start; Android Keystore via SecureStore.java; Settings > Account > Log out revokes on server, needs internet, wipes device + FCM address); redeem still needed every time
- [x] Fixed two 7.1.0 bugs found on the way: ring.openSetup() called a missing function (Android "Challenge alerts" setup never opened); shake never started on new Chrome versions (DeviceMotionEvent.requestPermission exists there)
- [x] Tests: server suites 232/232; tools/ui-test/bs7.cjs 123/123; tools/ui-test/midway.cjs 100/100 levels; Android sources compile
- [x] Final tests: server 232/232; bs7.cjs 123/123; midway 100/100; bot 100/100; upgrade rehearsal 7.1.0 -> 7.2.0 on the same data and browser profile 14/14
- [x] Secret scan clean; commit c694fe9
- [x] DEPLOYED 2026-12-04 ~08:19 UTC:
  - VPS: new backup.sh installed first (KEEP_MIN 20040), backup mychat-2026-12-04-0818 (10 backups kept); rollback copies image mychat:rollback-710 + /home/mychat/mychat-src-710.tgz; shipped server.js + backup.sh; rebuilt the mychat container only. n8n/Evolution/Traefik: same container ids and start times.
  - Data: users 2 -> 2, messages 794 -> 794, accounts and key material identical, logins 4 -> 4, integrity ok; SIGNUP_ENABLED=false.
  - Sessions: the phone signed in with 7.1.0 that day is now long-lived. Three older browser sessions (end 23/24 Dec) become long-lived the next time they are used.
  - Web: main = c694fe9, pushed without force. Live guest checks 14/14.
  - APK release/BrainSkillz-7.2.0.apk (7200 / 7.2.0, same signer 0b5afc5e...; contains @capacitor/app and SecureStore).
- [ ] NEXT (owner): phone tests from the final report (no real device was available: hardware Back, Keystore storage, shake, reboot, log out)
- ROLLBACK WARNING: server 7.1.0 deletes everything older than 3 days about 20 s after it starts, and its backup.sh prunes backups older than 70 h. Do NOT roll the server or backup.sh back without taking a fresh backup and asking the owner. A web-only rollback = new commit on main with the tree of d3f07b2.
- Note for later: "change unlock code" re-encrypts the whole history in one request (13 MB body limit); with messages now kept forever this will eventually be hit.

---

# PROGRESS (resume file) - BrainSkillz v7.1.0 (branch brainskillz-v71, from brainskillz-v7)

## v7.1.0 task: rebuild BrainSkillz to look/play like "Skills - Logic Brain Games" (started 2026-12-03)
- [x] Phase A reference: Play Store icon + 6 screenshots + YouTube videos -> design/skills-reference/ (frames in frames/<id>/, contact sheets in sheets/). Videos deleted after extraction.
- [x] Phase B design/SKILLS-BIBLE.md
- [x] Phase C build (UI replaced, engine/sync/stealth/alerts reused), side-by-side loop in design/compare/
  - [x] engine.js (new level table), art.js, games/common.js + g1..g6 (29 mini-games), play.js, ui.js, versus.js, store.js, audio.js, game.css, index.html, sw.js (bs-v3), version 7.1.0, light native colours
  - [x] boots in headless Chrome; bot cleared ALL 100 levels (PAR=1, batches), no page errors
  - [x] side-by-side comparisons (design/compare/compare.cjs -> design/compare/*.jpg, 36 screens), differences fixed over 3 passes; font switched to Acme (exact match, docs/fonts/acme.ttf)
  - [x] UI/redeem/privacy test tools/ui-test/bs7.cjs: 46/46 pass, no page errors
- [x] Redeem fix (guest: inline sign-in then code checked; signed in: unchanged; input autocap/correct/spellcheck off, trim)
- [x] Tests on final code: bot 100/100 (4 batches of 25, PAR=1); server suites 233/233; tools/ui-test/bs7.cjs 46/46 (redeem, privacy, alerts, 1v1, back button)
- [x] Review artifact (private): https://claude.ai/artifact/FpVRLEpYRnftjw6x2X16Xw  (builder design/compare/artifact.cjs)
- [x] Local preview: tools/preview.cmd -> http://localhost:8130 (127.0.0.1 only, throwaway data in %TEMP%/brainskillz-preview-data)
- [x] APK release/BrainSkillz-7.1.0.apk (7100 / 7.1.0, same signer 0b5afc5e…). It loads the LIVE site, so the new UI appears only after the web deploy.
- [x] Owner change request (2026-12-03): sign-up closed -> game-style box "Cloud sync is invite-only right now. Keep playing as guest!" (no error); server SIGNUP_ENABLED=false in server/docker-compose.yml (code default stays open for tests/preview). Tests: server/test/signup.js 10/10, all server suites 243/243, bs7.cjs 50/50. LIVE not changed yet (live 6.2.0 already reports full: 2/2 users, but the permanent switch arrives with the deploy; after deploy check SIGNUP_ENABLED inside the mychat container).
- [x] DEPLOYED 2026-12-03 ~11:20 UTC with owner approval.
  - Upgrade rehearsal on the PC first (live 6.2.0 -> 7.1.0 on the same data and browser profiles): 10/10 (old accounts, same code, old messages decrypt, saved login survives, old offline cache replaced).
  - VPS: backup mychat-2026-12-03-1117 (encrypted); rollback copies: image mychat:rollback-620 + /home/mychat/mychat-src-620.tgz; shipped only server.js, game.js, Dockerfile, docker-compose.yml; rebuilt the mychat container only. n8n/Evolution/Traefik: same container ids, up 6 weeks.
  - Data: users 2 -> 2, accounts and key material identical, logins 5 -> 5, integrity ok; messages 877 -> 872 (only the 5 that turned 3 days old: normal auto-delete).
  - Web: main 1e8f907 (tree of 265bbfd), pushed without force. Live checks as a guest 9/9 (version 7.1.0, all cache files 200, redeem step, invite-only box, level 1, new cache, no errors).
  - Live sign-up: SIGNUP_ENABLED=false in the container; config full=true; a signup call gets the invite-only answer.
- [ ] NEXT (owner): on a phone sign in with an existing account + redeem the real code (not testable by the assistant: it has no passwords/code), then install release/BrainSkillz-7.1.0.apk on both phones and check shake / 3 s hold / screenshot block / alerts.
- Rollback if needed: web = new commit on main with the tree of 7a7d9f2; server = unpack the src tgz in /docker/mychat, `sudo docker compose build && up -d` (or retag mychat:rollback-620 as mychat:latest and `up -d --no-build` after restoring the old compose file). Never touch other containers. Phones with APK 7100 need uninstall or a 6.2.0 build with a higher versionCode.
- Inferred (not seen in footage): some game rules (pairs misses, months order, fruit, vibration, faces), level placement 22,25,27,29,30,32-34,36+, multiplayer look; L40 clock game not built.

---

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

## v7.0.0 BrainSkillz (new task, started 2026-12-02)
- [x] Phase 1: research + game design doc + level plan -> `design/PHASE1-GDD.md` (local only, gitignored: repo is public).
- [x] Phase 1 approved (D1 no login wall, D2 async same-seed 1v1, D3 Brains 5/1/2, D4 indigo #2B2D6E). Extra: sign-in must look like a normal game account.
- [x] Phase 2 built: mockup artifact (local source `design/mockups/`, gitignored) with 11 mobile screens + 3 desktop, Light/Dark, 4 mascots (Pip, Kiko, Nimbo, Orbi), 6 tones: 3 code-made (`tools/make-romance.cjs`) + 3 CC0 recordings (Kistol: Forget Me Not, Snowfall; Aureolus_Omicron: music box cute tune; OpenGameArt, CC0).
- [x] Owner decided (autonomous brief): REDESIGN (mockups too cluttered). Kiko only (simplified, on Home/Results/level-up/alert). Alert tone R1 "Forget Me Not", music R2 "Snowfall" (CC0, Kistol, OpenGameArt) -> `docs/audio/*.mp3`. Luxury design system (Paper/Ink/saffron, Fraunces + Inter Tight self-hosted `docs/fonts`). 1v1 async same-seed, Brains 5/1/2, sign-in optional, redeem code only when signed in.

## v7.0.0 BUILD LOG (autonomous run, started 2026-12-02)
Decisions (studio-lead calls, logged):
- Game code = classic scripts under `docs/js/game/` (namespace `window.BS`), CSS `docs/css/game.css` scoped to `#game`. Chat CSS/JS untouched except texts + hooks.
- Mistakes cost TIME (timer bar shortens), no visible lives (clutter budget: gameplay = puzzle + round dots + timer bar only).
- Game progress lives in `localStorage bs.*` (survives chat logout). Server sync = new tables only, merge: stars/xp max, wallet (brains/streak/freezes) last-write-wins.
- Kiko simplified: fox cub, cream tail tip (no bulb), flat shapes, no outlines.
- Zone names: Sunrise, Meadow, Harbour, Forest, Dunes, Canyon, Glacier, Old Town, Night Sky, Summit (no "neon").
- Rotation adapts to finished games only (`BS.engine.available()`).
Steps: [x] 1 tokens/fonts/icons/Kiko/audio/shell/tabs/sign-in  [x] 2 engine/map/results/brains/daily/sync (server/game.js + test/game.js 29/29)  [x] 3 all 10 games written  [x] 4 1v1 (versus.js), settings, about  [~] 5 stealth+rename+alerts (web done; Android sources done, APK pending)  [ ] tests  [ ] deploy
- Alerts: ring.js/sw.js now "⏰ Your daily challenge ends soon!", Play/Later, Kiko overlay, R1 tone (mp3, synth fallback). Message push "🧩 New level unlocked!". Android: RingActivity redrawn (Paper/Ink, Kiko PNG from tools/make-icons.cjs), tone res/raw/forget_me_not.mp3, channel challenge_v1, label BrainSkillz, versionCode 7000.
- Tests: tools/ui-test/bs7.cjs = new UI test (game -> sign in -> redeem -> chat, privacy, alert, 1v1, bot level). Old ui5.cjs / privacy.cjs target the pre-v7 login/sky flow: LEGACY, kept for reference only.
- [ ] Phase 4 test/deploy/APK `release/BrainSkillz-7.0.0.apk`.

## v7.0.0 STATUS (end of autonomous run, 2026-12-02)
- Committed locally: 70d5189 + 6f102ba (Dockerfile now copies game.js: without it the container would crash). NOT pushed, NOT deployed.
- Passed: server suites (e2e 47, react 15, rekey 30, chpw 17, push 9, session 8, retention 32, ring 46, game 29), bs7 UI test 28/28, bot 100/100 levels (run before the last CSS class renames in memory.js/match.js).
- NOT re-run on final code: full bot 1-100 (the OS killed it for low memory; not restarted). Deploy was held back for that reason.
- APK built + signed with the same keystore: release/BrainSkillz-7.0.0.apk (versionCode 7000, signer sha256 0b5afc5e...cea8).
- To finish: run `LEVELS=1-100 PAR=2 node tools/ui-test/bot.cjs` (needs TEST_NODE_MODULES), then backup (`sudo /docker/mychat/backup.sh`), tar server/ -> scp -> `docker compose build && up -d` (mychat only), then `git push`.

## v7.0.0 DEPLOYED (2026-12-02)
- [x] Bot 1-100 in 4 batches (PAR=1): 100/100. bs7 28/28 (test now waits for /health instead of a fixed sleep: it was flaky when the machine was busy). Server suites all pass. Secret scan clean.
- [x] VPS backup mychat-2026-12-02-1133. Server rebuilt, mychat container only (healthy, FCM on, "BrainSkillz v7"); n8n/Evolution/Traefik untouched.
- [x] Web pushed (commit 26286c7): Pages serves 7.0.0 / SW cache bs-v1.
- [x] APK: release/BrainSkillz-7.0.0.apk (same keystore).
- NEXT (owner): install APK on both phones, run the phone tests in README (redeem, hide/shake, alert, versus). Not built: Colour Shade "sort" mode, Comeback challenge.

## v7.0.1 Redeem fix (2026-12-02)
- Bug: the Redeem sheet fired a check after 900 ms on a half-typed code; on a phone (slow typing + slow Argon2) that check was still running when the user tapped Redeem, and the tap was silently dropped (busy flag). Fix: no check on half-typed text; auto-check only when the typed length equals the known code length; one check at a time with the latest request queued; trims a keyboard's trailing space (second try); waits up to 10 s for the connection; real <form> so the keyboard Done/Go key submits; button shows "Checking".
- Tests: bs7.cjs now also covers slow typing with a pause, trailing space, Enter key (31/31, 3 runs). Web only: no server/APK change.
