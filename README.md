# 🧠 BrainSkillz (pehle Galaxy Relax / MyChat) — brain-training game ke peeche chhupa private chat — v7

Bahar se ye ek **brain-training game** hai (10 mini-games, 100 levels, Kiko lomdi mascot). Andar **sirf 2 log** ka private chat hai.
Messages, photos, files aur profile **aapke browser me hi encrypt** hote hain. Server ko sirf ciphertext milta hai.

🌐 **Live app:** https://veonreen.github.io/my-chat/
🖥️ **Backend (VPS):** https://chat.srv1898582.hstgr.cloud
📦 **Code:** https://github.com/veonreen/my-chat

**Poora app UI English me hai. Ye README Hinglish me hai.**

---

## ⏰ v7.2.1 (Android wake-up alert)

- **Zyada tez:** tone **ALARM volume** par bajta hai (silent mode me bhi). Phone ke alarm volume se shuru (kam se kam 30%), har 2 sec ek step upar, **20 sec par 100%**; khatam hone par aapka purana volume **wapas** (app beech me band ho jaye tab bhi). Tone ka naya louder version: `tools/make-alert-tone.cjs`.
- **Full screen:** lock / screen off par poori screen. Phone **use karte waqt** Android sirf banner dikhata hai, jab tak app khula na ho ya aap **"Pop-up over other apps"** allow na karo.
- **Setup + checklist:** Settings → **Challenge alerts** / **Test challenge alert**: Notifications, Full-screen, Battery, Alarm volume (✓/✗ + **Fix**), realme/OnePlus ke steps, aur **Test on lock screen (10 s)**. Iske liye **APK 7.2.1** chahiye.
- **Tests:** `gradlew :app:testReleaseUnitTest` (loudness plan), `tools/android-test/alert.cjs` (Android emulator par asli alert), `tools/ui-test/bs7.cjs`.

## 🆕 v7.2

- **Back button (Android + browser):** ek screen peeche. Mini-game → level list → Home; Settings ke andar ki screen → Settings; khula popup pehle band. Home par pehli baar "Press back again to exit", 2 second me dobara = bahar. (Android me iske liye **naya APK 7.2.0** chahiye.)
- **Chat se game me:** chat header me upar-left **game controller button**. Ye button, Back, shake, 3 second hold aur app chhodna: sab chat turant hata kar **chalte hue mini-game ke beech me** le jaate hain (aapka "Continue" level, round 2 ya 3, timer chalu). Ye round kuch bhi **save nahi karta**: na stars, na Brains, na streak, na 1v1.
- **Koi auto-delete nahi:** na server par (3 din wala job hata diya), na phone se (1 ghante wala clear hata diya). Message tabhi hat'ta hai jab aap khud "delete for everyone" karo. Phone par koi message save nahi hota (sirf memory me, jab tak chat khuli ya app chalu).
- **Ek baar login:** phone par ek baar sign in, phir hamesha signed in (Android me token Android Keystore se sealed). **Settings → Account** me naam aur **Log out** (server par session band, phone ka data aur alert address saaf; internet chahiye). **Redeem code har baar** chahiye, pehle jaisa.
- **Backup:** aakhri **14 din** ke.

## 🧩 v7 me kya naya hai (BrainSkillz)

- **Naya naam + icon:** BrainSkillz (Kiko fox). Android app ka naam bhi BrainSkillz. Package/keystore **wahi** hai, isliye purane app ke upar **update** ho jata hai.
- **Game pehle:** app kholte hi game dikhta hai (Home, Levels, Versus, Me). **10 games:** Tap in Sequence, Odd One Out, Memory Grid, Match the Correct Items, Colour Shade, Is This Correct?, Reflex, Balance Logic, Match the Picture, Maze. **100 levels** (10 zones x 10), har 10vi level boss. Har level seed se banta hai, to fair aur seekhne layak hai.
- **Brains** (start 5): retry = 1 Brain, skip = 2 Brains. Naye star par +1. Daily challenge +3 Brains. Streak + Streak Freeze. Kabhi kabhi bonus chest.
- **Sign-in optional:** "Sign in to sync" se progress sync hota hai. Bina sign-in ke bhi game chalta hai (local).
- **Versus (1v1):** dost ko challenge bhejo. Dono ko **same level, same seed**. Jiska score zyada wo jeete (tie me jo tez). Async: jab time mile tab khelo. Server par naye tables: `game_state, game_levels, game_daily, game_matches` (chat tables ko nahi chhua).
- **Chat kholne ka tareeka:** Game me **Me → Settings → Redeem code** me apna unlock code daalo (sirf **sign-in ke baad** kaam karta hai). Galat code = "Invalid code". Sahi code = hidden chat. Code README/repo me nahi hai.
- **Chhupne ke tareeke wahi:** app chhodte hi / shake / 3 second hold = chat DOM se hata kar game dikhta hai. FLAG_SECURE + native cover bhi wahi.
- **Alerts (disguised):** message aane par "🧩 New level unlocked!". Wake-up alert ab "⏰ Your daily challenge ends soon!" (Kiko wali full-screen, buttons **Play / Later**, tone "Forget Me Not" jo 10 sec me dheere se tez hoti hai). Kahin "call/ring/sky" shabd nahi. Settings me: **Challenge alerts** (permissions wizard) aur **Test challenge alert**.
- **Music/SFX:** Snowfall (low volume), Settings me Music/Sound toggle. Credits: About me (CC0, Kistol via OpenGameArt).
- **Design:** Light/Dark, Fraunces + Inter Tight fonts (self-hosted), saffron accent, spring animations.

### Tests (v7)
`node server/test/game.js` (sync + 1v1, 29 checks) aur baaki server suites; `tools/ui-test/bs7.cjs` (redeem, privacy, Back, chat -> mid-game, ek-baar-login, logout, no auto-delete, alerts, 1v1); `tools/ui-test/midway.cjs` (saare 100 levels beech se); `tools/ui-test/bot.cjs` (bot saare 100 levels khelta hai). Purane `ui5.cjs` / `privacy.cjs` pre-v7 flow ke liye the (legacy).

### Abhi nahi bana (next steps)
Colour Shade ka "sort" mode, Comeback challenge, Versus me live rematch, level-wise leaderboard.

> Neeche ka text v6 tak ka hai. Jahan "Galaxy Relax / aasmaan / sky / meteor" likha hai, wahan ab **BrainSkillz / game / challenge alert** samjho (technical details wahi hain).

---

## 🚀 Kaise use karein

1. Dono users app kholo: https://veonreen.github.io/my-chat/ (Chrome me menu → **Add to Home screen** se install karo).
2. **Log in** karo (username + password). Naya user ho to **Join** dabao (username, naam, password). **Ab koi Secret Key nahi hai.**
   **v7.2:** ek phone par **ek hi baar** login. Uske baad app seedha game par khulta hai; chat ke liye bas code (Settings → Redeem code).
3. Aasmaan dikhega. Neeche **"Name your planet..."** box asal me unlock box hai. **Unlock code** wahan type karo, chat turant khul jayega (Send/Enter nahi dabana).
4. Settings → **Notifications** on karo. App band hone par bhi "🌟 A new star is shining" aayega.

> ⚠️ **Unlock code hi encryption key hai.** Bhool gaye to purane messages kabhi wapas nahi aa sakte (na main, na server). Code is README me jaanbujh kar nahi likha, kyunki repo public hai. Isko kahin safe likh lo.

---

## 🕶️ Stealth Mode — kaise kaam karta hai

| Step | Kya hota hai |
|---|---|
| 1. App kholo | Naam, icon, title, splash sab **Galaxy Relax**. Login screen par koi "chat" jaisa shabd nahi. |
| 2. Login | Username + password. |
| 3. Aasmaan (decoy) | Asli **3D** aasmaan. **Ungli se ghumao**, **do ungli se zoom**, **planet par tap** karo to chhota effect. Door ke planets dheere aur blur, paas ke tez, to gehrai (parallax) dikhti hai. |
| 4. Unlock code | "Name your planet..." box me code type karo. Box me **normal text** dikhta hai, par autocomplete / autocorrect / spellcheck / keyboard suggestions **band** hain. Match hote hi box khali ho jata hai aur chat khulta hai. |
| 5. Galat text | Kuch nahi hota (na error, na awaaz). |
| 6. Chat khula hai | Jab tak app chhodo nahi, sab chalta rehta hai. |
| 7. Auto-hide | App band, tab/app badla, screen off, window blur => **turant** aasmaan par wapas. |
| 8. Panic | **Phone hilao (shake)** ya **header / khali chat background par 3 second daba ke rakho** => turant aasmaan. Message par chhota long-press (menu) pehle jaisa chalta hai. Menu me **"Back to the sky"** bhi hai. **v5:** phone par ye hold ab touch events se chalta hai, daba ke rakhne par ek **progress ring** bharta dikhta hai, aur ungli thodi hilne se hold nahi tootta (bahut door khiski to cancel). |

- Jab aasmaan dikh raha hai, **chat ka koi message page (DOM) me hota hi nahi**. Poora chat wala hissa page se hata diya jata hai.
- Notification dabane par bas app aage aata hai. **Chat seedha nahi khulta**, code phir bhi type karna padta hai.
- Aasmaan par naya message aaye to ek **sunehra taara chamakta** hai (ye sirf ginti se pata chalta hai, decrypt nahi hota).
- Icon par unread number/badge kabhi nahi aata. Aap aasmaan par ho to dusre ko aap "online" nahi dikhte.

### Themes (Settings → Appearance)
- **Light (default)**: "Ivory Luxury". Ivory/cream, champagne gold sirf accents me. Subah ka aasmaan (halka neela → pink → peach), pastel matte planets, behte baadal, halke roshni ke kan. Chat me frosted-glass bubbles.
- **Dark**: "Black & Gold". Gehra kaala, gold bahut kam. Raat ka asli aasmaan (halki Milky Way, hazaaron taare). Glass bubbles par halka gold kinara.
- **Auto**: **6 AM se 7 PM Light**, raat ko Dark.
- Desktop par apna layout: **side rail + ek bada conversation card + profile card** (list pane nahi, kyunki baat sirf ek insaan se hai).

### v6.2 me naya
- **Ring ab "Meteor shower" alert hai:** phone call jaisa nahi dikhta. Lock screen par "Meteor shower is live! 🌠 / Best viewing right now", ulka-pind ki animation, buttons **Watch / Dismiss**, awaaz ek alarm **chime**. Settings me naam: **Sky event alerts** aur **Test sky alert**.
- **Privacy fix:** app wapas kholne par chat ka ek pal ka flash band (FLAG_SECURE + native aasmaan-parda + web par turant lock).

### v6.1 me naya (Ring pehla version)
- **Ring (wake-up alert):** chat header ka button doosre phone par loud alert bajata hai, phone locked ho tab bhi (v6.2 me iska roop badal gaya: upar dekho).
- **Android app (APK)** ab hai: wahi Galaxy Relax, par ring ke liye zaroori. Web update karne par app dobara install nahi karna padta.
- **Message alert** bhi ab Android app me FCM se aata hai: *"🌟 A new star is shining"* (koi naam/text nahi).

### v5.1 me naya
- (Us version ke auto-clear / 3-din delete rules v7.2 me hata diye gaye.)

### v5 me naya
- **Aasmaan (approved animation):** 4 asli planets (chhalle wala gas giant, samundar wala planet + chaand, craters wala patthar, barfeela chhota planet), door ke dhundhle planets, taare, shooting stars. **60 fps target**: phone slow ho to resolution aur effects **apne aap** halke ho jate hain, jagah milte hi wapas badh jate hain. **Phone tilt karo** to aasmaan halka sa ghoomta hai (parallax).
- **Ivory Rose Luxury** default theme (Light) aur gehra Dark theme. Dono me text aur bubbles ka contrast badhaya gaya hai.
- **Composer upar:** message box thoda upar uthaya, neeche ki patli line aur typing ke time ki outline hata di.
- **Jump to latest:** purane messages padhte waqt neeche ek chhota ⬇ button aata hai, dabate hi latest par chala jata hai.
- **Right panel (desktop):** photos na hon to "No shared photos yet".
- (v7.2 me **auto-clear aur 3 din wala delete hata diya**: upar "v7.2" dekho.)

### Mazedaar chat
- Naya message **pop/bounce** ke saath, bhejte waqt **whoosh** sound.
- **Double-tap** => ❤️ udta hai. **Long-press** => 😂 🔥 👍 😮 😢 ❤️ reactions. Reactions bhi **encrypted**.
- **Word effects**: "happy birthday" => confetti, "love" => hearts ki baarish, "congrats" => fireworks. (Settings me band kar sakte ho.)
- Typing bubble (teen uchalte dot), sound effects on/off.

---

## 🔐 Encryption aur Security (sach-sach)

**Unlock code = encryption key**
- Key = **Argon2id** (64 MiB memory, 3 rounds, 1 lane; browser me ek Web Worker me, to screen nahi atakti) se **unlock code + fixed app salt + per-install random salt** se banti hai. Phir AES-GCM-256 (Web Crypto, non-extractable).
- **Code ya uska koi hash server ko kabhi nahi jaata.** Server ke paas sirf: random **per-install salt**, ek chhoti **encrypted "check" value**, aur key version number. Code sahi hai ya nahi, ye phone par hi us check value ko decrypt karke pata chalta hai.
- **Key sirf memory me** rehti hai. Lock / reload / logout par bhool jati hai. Device par kuch bhi save nahi hota, sirf code ki **lambai** (kitne letters), taaki pata chale kab try karna hai. Ek hi session me dobara unlock **turant** (memory me ek throw-away check se), pehli baar Argon2 ke kaaran ~0.5 sec lagta hai.
- Message ka encryption **message-id ke saath bind** (AAD), reaction **(message-id, reactor)** ke saath. Koi ciphertext idhar-udhar nahi badal sakta.
- **Encrypted:** message text, reply preview, file naam/size/type, photos, documents, voice, reactions, profile naam/about.
- **Server ko plain dikhta hai:** username, kisne kisko bheja, kab bheja, ticks, file ka size. "Kya likha" nahi dikhta.
- **Web Push me message text ya sender ka naam nahi** hota. Hamesha "🌟 A new star is shining".

**Code kitna lamba ho (zaroori)**
- Code chhota ho to kamzor key hai. Agar kisi ko database ya backup ki copy mil jaye, wo offline guesses laga sakta hai. Argon2id guess ko **dheema** karta hai, **rok nahi sakta**. Isliye **12 ya zyada characters** rakho (symbol + naam + digits mila ke). Per-install random salt ye ensure karta hai ki guesses har install ke liye alag se karne padte hain.
- Server ko pehle se pata hone wali cheez (check value) aur lambai ka andaza hi sabse kamzor kadi hai. **Is wajah se code ko kahin type/share mat karo.**

**Change secret code (Settings)**
- Code = key, to **sab kuch re-encrypt** hota hai: messages, reactions, profile, files. Order: sab kuch padho (dump) → purani key se decrypt → nayi key se encrypt → files "parked" → ek hi **atomic commit** server par. Is dauran koi naya message aa jaye to commit mana ho jata hai ("stale") aur app dobara shuru karta hai. Beech me fail ho to kuch nahi bigadta (server commit par hi badalta hai).
- Dusre phone ko turant pata chal jata hai, wo **lock ho jata hai** aur naya code poochta hai (wo code aap dono ko khud ek doosre ko batana hai).

**App Lock**
- **v7.2: ek baar login.** Session Log out tak chalta hai (server use revoke kar sakta hai; password badalne par dusre devices band). Token phone par sealed rehta hai (Android Keystore; browser me non-extractable key). **Unlock code / encryption key ab bhi sirf memory me**, kabhi save nahi hoti.
- App background me jaye / screen off ho => chat turant chhup jata hai (aasmaan), key memory se hat jati hai. Wapas aane par bas code type karo, login nahi.
- **Log out** par sab local data, saved session, push subscription aur alert address hat jaate hain, aur server par session band ho jata hai.
- Server **har request par session dobara check** karta hai (socket par bhi). Password badalne par dusre devices ke session turant band.
- **Signup permanently band** (v7.1): `server/docker-compose.yml` me `SIGNUP_ENABLED=false`. Naya account koi nahi bana sakta; app me error ki jagah game jaisa message aata hai: "Cloud sync is invite-only right now. Keep playing as guest!". Purane accounts ka login pehle jaisa. (Bilkul naye server install par, apne 2 account banane ke liye thodi der `true` karo, phir `false`.) `MAX_USERS = 2` limit bhi lagi hui hai.

**Server (VPS) hardening**
- **UFW firewall:** ports 22, 80, 443. **SSH:** sirf key, root/password login band. **Fail2ban**, **automatic security updates**.
- **Node app non-root**, **Docker**: read-only filesystem, capabilities band, memory limit 512 MB, koi port internet par expose nahi (sirf Traefik se HTTPS).
- **Rate limit:** login (20 / 10 min / IP), signup (8 / ghanta / IP), username lockout (8 galat => 10 min). CORS sirf `https://veonreen.github.io`.
- **Daily encrypted backup:** roz 03:00 IST, `age` (public-key) se encrypt, **aakhri 14 din** ke backup rakhe jate hain. "Delete for everyone" kiya message purane backups me 14 din tak (encrypted) reh sakta hai. **Private key sirf owner ke PC par** (`C:\Users\<aap>\mychat-backup-private-key.txt`).
- **v4 fresh start ke purane backups** (jo purane messages rakhte hain) naye system ke test hone ke **7 din baad apne aap delete** ho jate hain (`/etc/cron.d/mychat-purge-prev4`).

---

## ✨ Features

| Feature | Kaise kaam karta hai |
|---|---|
| Login / Join | Username + password. Password browser me PBKDF2 se stretch, server par **scrypt** hash. Session Log out tak. Max **2 users**. |
| Realtime | WebSocket (Socket.io): message / tick / typing / online turant. Net toote to reconnect + catch-up. |
| Ticks | ✓ sent, ✓✓ delivered, ✓✓ (rang) dekha |
| Header | Naam normal case me, "online" ya "last seen today at 7:34 am" |
| Reply, Copy, Star, Edit | Swipe / long-press / right-click. Edit 15 minute tak |
| Delete for everyone | Dono taraf se hat jata hai, file bhi VPS se |
| Photos, Documents, Voice | Auto compress + encrypt, ~6 MB tak |
| Reactions, word effects, sounds | Upar "Mazedaar chat" dekho |
| Avatars | Saaf initial-letter avatars (photo upload nahi) |
| Stealth Mode | Upar dekho |
| Themes | Light / Dark / Auto |
| Notifications | **App band ho to Web Push (VAPID)**, hamesha "A new star is shining" |
| PWA | Install, shell offline khulta hai |

---

## 🧱 Kaise bana hai

```
 Browser (GitHub Pages, vanilla JS PWA)           encrypt/decrypt yahin hota hai
     │  WSS / HTTPS
     ▼
 Traefik (pehle se VPS par, auto Let's Encrypt SSL)
     ▼
 mychat container (Node.js + Express + Socket.io + SQLite)
     ├─ /data/mychat.db      (users, ciphertext messages, sessions, push subs, salt + check value)
     ├─ /data/files/         (encrypted attachments)
     └─ Web Push (VAPID) ──► browser push service ──► phone/PC notification
```

```
my-chat/
├─ docs/                  ← Frontend (GitHub Pages)
│  ├─ index.html, css/style.css, sw.js, manifest.webmanifest, icons/, fonts/
│  └─ js/  config icons util crypto api emoji fx app chat stealth boot kdf-worker   vendor/ (socket.io, argon2, galaxy3d)
├─ server/                ← Backend (VPS par Docker me)
│  ├─ server.js, backup.js, backup.sh, Dockerfile, docker-compose.yml
│  ├─ test/ (e2e, push, chpw, react, rekey, session, retention, ring)   tools/ (decrypt-backup.mjs, fresh-start.js)
├─ tools/galaxy3d/        ← 3D aasmaan ka source + build script
├─ backend/               ← PURANA Apps Script backend (reference)
└─ README.md
```

---

## 🛠️ Developer: change karke dobara deploy kaise karein

**Frontend** (`docs/`):
```bash
git add -A && git commit -m "change" && git push      # 1-2 minute me GitHub Pages par live
```
Naya version sab devices par bhejna ho to `docs/sw.js` me `CACHE = 'galaxy-vN'` aur `docs/js/config.js` me `MYCHAT_VERSION` badlo.
**3D aasmaan** badalna ho to `tools/galaxy3d/galaxy.src.js` edit karo, phir `cd tools/galaxy3d && npm init -y && npm i three esbuild && node build.cjs`. Icons Lucide (`docs/js/icons.js`), fonts Sora + Manrope (`docs/fonts/`, khud hosted), Argon2 = hash-wasm (`docs/js/vendor/argon2.js`, MIT).

**Backend** (`server/`):
```bash
cd server
tar czf /tmp/s.tgz --exclude=node_modules --exclude=data --exclude=test package.json package-lock.json server.js fcm.js game.js backup.js Dockerfile docker-compose.yml .dockerignore
scp -i ~/.ssh/mychat_vps /tmp/s.tgz mychat@<VPS-IP>:/docker/mychat/src.tgz
ssh -i ~/.ssh/mychat_vps mychat@<VPS-IP> 'cd /docker/mychat && tar xzf src.tgz && rm src.tgz && sudo docker compose build && sudo docker compose up -d'
```
Sirf `mychat` container dobara banta hai. n8n / Evolution API / Traefik ko koi asar nahi. (VPS par docker ke liye `sudo` lagta hai.)

**Naya salt + check value banana (fresh start ya naya install):** apne PC par code se `ksalt` (32 hex) aur `kc` banao (app ke `crypto.js` jaisa Argon2id), phir VPS par
`CONFIRM=yes node tools/fresh-start.js /data <ksalt> <kc>` (container ke andar). Ye **sab messages/files/reactions/sessions** hata deta hai aur 2 accounts rakhta hai. **Pehle backup lo.** Code VPS par kabhi nahi jaata, sirf `ksalt` aur `kc`.

**Useful commands (VPS par):**
```bash
sudo docker logs -f mychat
sudo /docker/mychat/backup.sh                  # abhi backup lo
sudo fail2ban-client status sshd
```

**Backup restore (apne PC par):**
```bash
scp mychat@<VPS-IP>:/docker/mychat/backups/mychat-<date>.tar.gz.age .
cd server && npm install --no-save age-encryption
node tools/decrypt-backup.mjs ../mychat-<date>.tar.gz.age out.tar.gz
tar xzf out.tar.gz        # backups/snap-*.db (SQLite) + files/
```

**Tests (apne PC par, local):**
```bash
cd server && npm install --no-save socket.io-client@4
node test/e2e.js     # 47: login/join, realtime, ticks, files, rate-limit
node test/react.js   # 15: reactions, purani DB ka migration, push text
node test/rekey.js   # 30: key material, dump/rekey (atomic), stale, fresh-start tool
node test/chpw.js    # 17: password change, session revocation, lockout
node test/push.js    # 9: Web Push
node test/session.js    # 15: ek-baar-login, restart, logout/revoke
node test/retention.js  # 14: kuch bhi auto-delete nahi, backup 14
node test/ring.js       # 46: challenge alert
node test/game.js       # 29: sync + 1v1
node test/signup.js     # 10: signup band
```

**UI test (headless Chrome, local server; live ko nahi chhuta).** `puppeteer-core` chahiye:
```bash
TEST_NODE_MODULES=<puppeteer-core wala folder> node tools/ui-test/bs7.cjs
TEST_NODE_MODULES=<...> node tools/ui-test/midway.cjs
TEST_NODE_MODULES=<...> LEVELS=1-25 PAR=1 node tools/ui-test/bot.cjs
```

---

## 📱 Android app + Challenge alert (wake-up alert; v6 me "Sky alert")

**Kaise kaam karta hai (simple):** Chat ke header me **meteor wala button** hai. Dabate hi aapka server Google ke **FCM** ko ek chhota *data-only* message bhejta hai (sirf ek code, koi naam/text nahi). Doosre phone ka app jaag kar **"Meteor shower is live! 🌠"** screen dikhata hai, jisme **"Best viewing right now"** likha hota hai. Ye **phone call jaisa bilkul nahi dikhta**: koi caller, koi hara/laal button nahi. Screen par raat ka aasmaan hai, taare jhilmilate hain aur ulka-pind (meteors) giri jaate hain.

- **Awaaz:** "sky chime" (ghanti jaisi alarm chime, ringtone nahi). Dheere shuru, **10 second me poori tez**, **alarm volume** par (silent mode me bhi), zordaar vibration, **45 second** tak. Ring ke dauran alarm volume 80% se kam ho to badha deta hai, baad me purana wapas.
- **Notification:** category *Alarm*, channel ka naam **"Sky events"**. Kahin "call" shabd nahi.
- **Buttons:** **Watch** (phone unlock + app khulta hai, phir bhi aapka **unlock code** maangta hai) aur **Dismiss** (alert band).
- **Bhejne wale ko status:** *Sent → Seen → Watching / Dismissed / Missed*.
- **Limits (abuse guard):** ek insaan **30 second me 1 hi alert** bhej sakta hai (server par check), aur ghante me max 20. Alert ka data (kaun, kab) server par rehta hai (v7.2: koi auto-delete nahi).
- **Windows / browser:** tab khula ho to wahi meteor screen + loop wali chime. Tab band ho to notification aata hai jo Watch/Dismiss tak rukta hai (Chrome/Edge chalu hona chahiye; Windows ki limit).

### Privacy fix (v6.2): app kholne par chat ek second ke liye dikhna band
Pehle app wapas kholne par Android purani screen ki **photo** ek pal ke liye dikha deta tha. Ab do jagah rok lagi hai:
1. **Android app:** `FLAG_SECURE` (Recents me app ka preview **kaala**, screenshot / screen-recording bhi band) + app se bahar jaate hi **aasmaan jaisa native parda (cover)**. Parda tab hatta hai jab web page bataye ki "aasmaan ban gaya". 7 second ka safety timer hai taaki parda kabhi atak na jaye.
2. **Web:** app chhodte hi (hidden / pagehide / blur / freeze) chat ka DOM **usi pal** hata diya jata hai, koi async gap nahi. App hamesha **aasmaan se hi shuru** hota hai.
> Dhyan: FLAG_SECURE ki wajah se **is app ka screenshot nahi le sakte** (jaan-boojh kar).

### Phone me ye permissions allow karni hain (app khud step-by-step batata hai)
Settings → **Sky event alerts** (pehli baar apne aap bhi khulta hai):
1. **Notifications** → Allow
2. **Full-screen alerts** (Android 14+) → "Allow full screen notifications" ON
3. **Battery** → "Don't optimise" / Unrestricted
4. **Auto-start / background** (realme, OnePlus, Xiaomi, Vivo, Samsung): app ko background me chalne do. App brand ke hisaab se guide dikhata hai.
5. Phone ki **Alarm volume** theek rakho (alert isi par bajta hai).

**Test sky alert:** Settings me ye button apne hi devices ko alert bhejta hai, taaki pata chale sab set hai.

### Ye tests apne asli phones par zaroor karo
**A. Privacy (chat 1 frame bhi na dikhe):**
1. Chat kholo → **Home** button → app wapas kholo → seedha aasmaan, chat kabhi nahi dikhna chahiye.
2. Chat kholo → **Recents** (app switcher) kholo → app ka card **kaala/khali** dikhe, chat nahi.
3. Chat kholo → **screen off** → on → aasmaan dikhe.
4. App **swipe karke band** karo → dobara kholo → aasmaan.
5. Dono taraf 5-5 baar karo, aur dhyan se dekho (slow-motion video bhi le sakte ho, par screen-record FLAG_SECURE se kaala aayega; dusre phone ke camera se record karo).

**B. Sky alert:**
1. **Screen on, app khula** → dost button dabaye → upar heads-up card (Watch/Dismiss).
2. **Phone locked, screen off** → meteor screen, chime dheere se tez, vibration (~5 sec me).
3. **App recents se swipe karke band** (force stop **nahi**) → alert aana chahiye.
4. **Phone restart ke baad** (app kholo mat) → alert aana chahiye.
5. **Watch** → lock ke baad app khulta hai, aur **unlock code** maangta hai.
6. **Dismiss** → awaaz ruk jaye, bhejne wale ko *Dismissed* dikhe.
7. **Silent mode** me bhi awaaz aani chahiye.
8. **Message alert:** app band ho, dost message bheje → *"🌟 A new star is shining"*.
> Dhyan: Settings → Apps se **Force stop** karoge to Android Google ke messages rok deta hai (WhatsApp ke saath bhi yahi hota hai). Phir app ek baar kholna padega.

### Developer notes (Android)
- Code `native/` me hai (Capacitor 8). Build ke liye **JDK 21** + Android SDK chahiye. Release APK **apni keystore** se sign hota hai, jo **repo ke bahar** rehti hai. **Keystore ka backup rakho: kho gayi to APK update nahi hoga.**
- Firebase ki `google-services.json` (app ke liye) aur **service account file** (sirf VPS ke liye, read-only mount) repo me **kabhi nahi** jati; dono `.gitignore` me hain.
- Server me FCM ka sender `server/fcm.js` hai (koi extra library nahi). Test: `node test/ring.js` (Google ka mock use karta hai). UI test: `tools/ui-test/bs7.cjs` (puppeteer-core + Chrome chahiye).
- Chime dobara banani ho: `node tools/make-chime.cjs out.wav` (file `native/android/app/src/main/res/raw/sky_chime.wav`).
- Foreground service type: `mediaPlayback` (call type nahi). Notification: `CATEGORY_ALARM` + full-screen intent.

## ❓ Dikkat aaye to

| Problem | Solution |
|---|---|
| "Connecting…" banner | Net check karo. App khud reconnect karta hai |
| "Cannot reach the server" | `sudo docker ps` me `mychat` healthy hai? `sudo docker logs mychat` |
| Code type karne par kuch nahi hota | Galat code, ya pehli baar ~0.5 sec lagta hai. Ek hi session me dobara turant khulta hai |
| Chat me "Could not be decrypted" | Us phone par purana code/key chal rahi hai. Lock karo, login karo, naya code type karo |
| Dusre phone ne code badla | Aapka phone lock ho jata hai. Login karke **naya code** type karo (dusre se pucho) |
| Login screen aa gaya | v5 me login raat 12 baje (IST) khatam hota hai. Din me ek baar login karo, baaki din seedha aasmaan |
| Purane messages screen se gayab | 1 ghante ka auto-clear (seen ke baad): code dobara type karo. Agar message **3 din se purana** hai to wo permanent delete ho chuka hai, wapas nahi aayega |
| Dono phones par purana version | Settings ke neeche "Galaxy Relax v..." (abhi 5.0.0). App band karke kholo |
| App band hone par notification nahi | Settings → Notifications on? iPhone par pehle "Add to Home Screen" |
| "This galaxy already has two explorers" | Limit 2 users (`MAX_USERS` in `server/server.js`) |

---

## ⚙️ Limits

- Sirf 2 users, 1 chat. Message 4000 characters tak; file ~6 MB tak.
- Notifications ke liye phone/browser ka push service chahiye, isliye net zaroori hai.
- Is VPS par n8n aur client ki Evolution API bhi chal rahi hain. Chat app unse alag container me hai, par CPU/RAM share hota hai.
