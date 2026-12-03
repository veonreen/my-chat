package com.galaxyrelax.app;

/** Constants shared by the ring code. */
final class Cfg {
    private Cfg() {}

    /** Public API of the BrainSkillz server (same one the web app talks to). The ring reply needs no login. */
    static final String API = "https://chat.srv1898582.hstgr.cloud/api";

    static final String CH_RING = "challenge_v1";      // "Challenge alerts": the alarm-style alert (high importance, we play the chime ourselves)
    static final String CH_STAR = "star_v1";     // the quiet "new level" alert and the "ended" note
    static final String CH_OLD_RING = "sky_v1"; // removed on start (old name)
    static final int NOTIF_RING = 4101;
    static final int NOTIF_STAR = 4102;

    /** How long one ring lasts. The server stops it as well. */
    static final long RING_MS = 45_000L;
    /** The tone starts soft and reaches full volume after this long. */
    static final long RAMP_MS = 10_000L;

    // Disguised texts: no names, no "chat", no message text, no "call".
    static final String TXT_RING = "⏰ Your daily challenge ends soon!";
    static final String TXT_SUB = "Play now to keep your streak.";
    static final String TXT_MISSED = "⏰ A daily challenge just ended";
    static final String TXT_STAR = "🧩 New level unlocked!";
    static final String APP_NAME = "BrainSkillz";

    static final String PREFS = "galaxyring";
    static final String PREF_TOKEN = "fcmToken";
    static final String PREF_STAR_ON = "starAlerts";
    static final String PREF_THEME = "coverTheme";   // "light" | "dark": colour of the privacy cover

    static final String ACT_START = "com.galaxyrelax.app.RING_START";
    static final String ACT_ANSWER = "com.galaxyrelax.app.RING_ANSWER";
    static final String ACT_DECLINE = "com.galaxyrelax.app.RING_DECLINE";
    static final String ACT_ENDED = "com.galaxyrelax.app.RING_ENDED";
    static final String EXTRA_ID = "id";
    static final String EXTRA_ACK = "ack";
}
