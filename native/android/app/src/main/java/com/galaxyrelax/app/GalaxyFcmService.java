package com.galaxyrelax.app;

import android.content.Context;

import androidx.annotation.NonNull;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Receives the server's DATA-ONLY messages (no names, no text):
 *   t=r  -> ring (i = ring id, a = one-time reply token)
 *   t=x  -> stop ringing (answered/declined elsewhere, or no answer)
 *   t=s  -> the quiet "new star" alert
 * Runs even when the app is closed or the phone is asleep (high priority).
 */
public class GalaxyFcmService extends FirebaseMessagingService {
    @Override public void onMessageReceived(@NonNull RemoteMessage m) {
        Map<String, String> d = m.getData();
        String t = d.get("t");
        if (t == null) return;
        switch (t) {
            case "r": {
                String id = d.get("i"), a = d.get("a");
                if (id != null && !id.isEmpty()) RingService.start(getApplicationContext(), id, a == null ? "" : a);
                break;
            }
            case "x": RingService.stopRing(getApplicationContext(), d.get("i")); break;
            case "s": Notif.star(getApplicationContext()); break;
            default: break;
        }
    }

    @Override public void onNewToken(@NonNull String token) {
        getApplicationContext().getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE).edit().putString(Cfg.PREF_TOKEN, token).apply();
        GalaxyRingPlugin.tokenRefreshed(token);               // if the app is open, it tells the server right away; otherwise on the next start
    }
}
