package com.galaxyrelax.app;

/** Constants shared by the ring code. */
final class Cfg {
    private Cfg() {}

    /** Public API of the Galaxy Relax server (same one the web app talks to). The ring reply needs no login. */
    static final String API = "https://chat.srv1898582.hstgr.cloud/api";

    static final String CH_RING = "ring_v2";     // incoming wake-up call (high importance, we play the sound ourselves)
    static final String CH_STAR = "star_v1";     // the quiet "new star" alert and the "missed" note
    static final int NOTIF_RING = 4101;
    static final int NOTIF_STAR = 4102;

    /** How long one ring lasts. The server stops it as well. */
    static final long RING_MS = 45_000L;
    /** The tone starts soft and reaches full volume after this long. */
    static final long RAMP_MS = 10_000L;

    // Disguised texts: no names, no "chat", no message text.
    static final String TXT_RING = "🌙 Your star is calling";
    static final String TXT_MISSED = "🌙 Your star called";
    static final String TXT_STAR = "🌟 A new star is shining";
    static final String APP_NAME = "Galaxy Relax";

    static final String PREFS = "galaxyring";
    static final String PREF_TOKEN = "fcmToken";
    static final String PREF_STAR_ON = "starAlerts";

    static final String ACT_START = "com.galaxyrelax.app.RING_START";
    static final String ACT_ANSWER = "com.galaxyrelax.app.RING_ANSWER";
    static final String ACT_DECLINE = "com.galaxyrelax.app.RING_DECLINE";
    static final String ACT_ENDED = "com.galaxyrelax.app.RING_ENDED";
    static final String EXTRA_ID = "id";
    static final String EXTRA_ACK = "ack";
}
