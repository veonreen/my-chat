# PROGRESS (resume file) - Galaxy Relax Phase 3 "Ring"

Updated after every step. If the session breaks: read this, continue at "NEXT".

## Done
- [x] Phase 2: Android shell (Capacitor 8) -> `native/`, APK 6.0.0 tested OK by owner on phone.
- [x] 5.1.0 retention: LIVE (1h device clear, 3-day permanent delete, backups keep last 3). Deployed 2026-12-01, 1867 old msgs removed, committed+pushed (88b0c35).
- [x] Firebase set up by owner: project `galaxy-relax`. Files in `D:\secrets\` (NEVER in repo/chat/logs).
- [x] Server: `fcm.js` (own FCM v1 sender, no new library), tables `fcm_tokens` + `rings`, actions `fcmreg` / `ring` / `ringack`(public, one-time token) / `fcmunreg`, 30 s cooldown + 20/h cap, socket events `ring` / `ringstate` / `ringstop`, FCM "star" alert for new messages, ring records deleted by the 3-day cleanup. Tests: `server/test/ring.js` 46/46; all older suites still pass (e2e 47, react 15, rekey 30, chpw 17, push 9, session 8, retention 32).

## Decisions (log)
- Service account file in `D:\secrets` is named `galaxy-relax-firebase-adminsdk-*.json` (not firebase-service-account.json): used as is.
- FCM field in requests is `fcm` (not `token`: that name is the login session in HTTP mode).
- Capacitor 8 needs JDK 21 (installed in `D:\Android\jdk21`).
- Version of this release: web + app 6.1.0, versionCode 6100.
- Native handles all rings/alerts inside the APK; the web layer skips its own overlay when running in the app (no double ringing).

## Written (not yet verified/deployed) - 2026-12-01
- [x] Web: docs/js/ring.js (overlay + looping tone ramping over 10 s, caller button/status, native bridge, setup wizard, Ring test), SW ring push (requireInteraction, Answer/Decline, stop/missed), CSS, icon bellRing, config 6.1.0, SW cache galaxy-v9.
- [x] Server: web-push stop (webPushStop), FCM 'x' stop, test ring.js 46/46.
- [x] Android: Cfg, Ack, Notif, RingService (CallStyle, alarm stream, ramp, vibration, 45 s), RingActivity (lock-screen call screen), RingReceiver (Decline), GalaxyFcmService, GalaxyRingPlugin, MainActivity, manifest permissions, ringtone res/raw/star_ring.wav (tools/make-ringtone.cjs), Firebase BOM 35.2.0, versionCode 6100 / 6.1.0. google-services.json copied into native/android/app (gitignored).

## Verified 2026-12-01 (before deploy)
- Server tests 8 suites: e2e 47, react 15, rekey 30, chpw 17, push 9, session 8, retention 32, ring 46 = 204/204 pass.
- UI test (headless Chrome, 2 phones) 44/44 incl. Ring button, overlay, tone, Seen/Declined/Answered, ring over decoy sky, Settings Ring test.
- APK 6.1.0 (versionCode 6100) built + signed with the SAME keystore, permissions/components checked with aapt2.

## NEXT
1. Build APK 6.1.0 and fix compile errors (gradle log in scratchpad).
2. Run: server tests, UI test (ui5.cjs incl. ring), then deploy ONLY if all pass: backup, secrets dir on VPS (mount ./secrets:/secrets:ro), rebuild mychat only, git push web, copy APK to release/GalaxyRelax-6.1.0.apk.
3. Final report (Hinglish) with exact phone tests.

## Blockers
- none
