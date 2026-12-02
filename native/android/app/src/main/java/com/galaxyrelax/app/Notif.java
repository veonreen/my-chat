package com.galaxyrelax.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/** Notification channels + the quiet "new star" alert and the "missed" note. */
final class Notif {
    private Notif() {}

    /** True while the app screen is showing: then no alert is needed (the app itself shows new messages). */
    static volatile boolean appVisible = false;

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        try { nm.deleteNotificationChannel(Cfg.CH_OLD_RING); } catch (Exception ignored) { /* ignore */ }
        NotificationChannel ring = new NotificationChannel(Cfg.CH_RING, "Sky events", NotificationManager.IMPORTANCE_HIGH);
        ring.setDescription("Sky event alerts");
        ring.setSound(null, null);                 // the alert service plays the chime itself (alarm volume)
        ring.enableVibration(false);               // ...and vibrates itself
        ring.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        ring.setShowBadge(false);
        nm.createNotificationChannel(ring);
        NotificationChannel star = new NotificationChannel(Cfg.CH_STAR, "Stars", NotificationManager.IMPORTANCE_DEFAULT);
        star.setDescription("A quiet alert when a new star is shining");
        star.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(star);
    }

    static boolean starAlertsOn(Context c) {
        SharedPreferences p = c.getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE);
        return p.getBoolean(Cfg.PREF_STAR_ON, true);
    }

    private static PendingIntent openApp(Context c) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 7, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** "🌟 A new star is shining": same text as the old web alert. No sender, no message text. */
    static void star(Context c) {
        if (!starAlertsOn(c) || appVisible) return;
        post(c, Cfg.NOTIF_STAR, Cfg.TXT_STAR);
    }

    /** Left behind when a ring ended without an answer. */
    static void missed(Context c) {
        post(c, Cfg.NOTIF_STAR, Cfg.TXT_MISSED);
    }

    private static void post(Context c, int id, String text) {
        try {
            ensureChannels(c);
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, Cfg.CH_STAR)
                .setSmallIcon(R.drawable.ic_stat_star)
                .setContentTitle(Cfg.APP_NAME)
                .setContentText(text)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(openApp(c));
            NotificationManagerCompat.from(c).notify(id, b.build());
        } catch (SecurityException ignored) {
            // notification permission not granted: nothing to show
        }
    }
}
