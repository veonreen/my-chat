package com.galaxyrelax.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;

/**
 * Borrows the phone's ALARM volume while an alert sounds and always gives it back:
 *  - the owner's own level is written to disk BEFORE it is touched;
 *  - Play / Later / timeout / service destroyed: restored directly;
 *  - app process killed in the middle: a watchdog alarm (re-armed every 2 s while ringing) restores it a few seconds later;
 *  - app force-stopped (that also cancels alarms): restored the next time the app process starts (GalaxyApp).
 */
final class AlarmVolume {
    private AlarmVolume() {}

    private static final String TAG = "BsAlert";
    private static final String PREF_SAVED = "alarmVolumeBefore";
    private static final long WATCHDOG_MS = 7000L;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE); }

    private static AudioManager audio(Context c) { return (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); }

    /** Remembers the owner's level and sets the starting level. Returns that starting level (-1: no audio service). */
    static synchronized int begin(Context c) {
        AudioManager am = audio(c);
        if (am == null) return -1;
        int max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM), cur = am.getStreamVolume(AudioManager.STREAM_ALARM);
        SharedPreferences p = prefs(c);
        if (!p.contains(PREF_SAVED)) p.edit().putInt(PREF_SAVED, cur).commit();       // commit: must survive a kill right after
        int start = RampPlan.startLevel(p.getInt(PREF_SAVED, cur), max);
        set(am, start);
        armWatchdog(c);
        Log.i(TAG, "alarm volume " + cur + "/" + max + " -> start " + start);
        return start;
    }

    static synchronized void step(Context c, int start, long elapsedMs) {
        AudioManager am = audio(c);
        if (am == null || start < 0) return;
        int max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM);
        int want = RampPlan.streamLevel(start, max, elapsedMs);
        if (am.getStreamVolume(AudioManager.STREAM_ALARM) != want) { set(am, want); Log.i(TAG, "alarm volume step " + want + "/" + max + " at " + elapsedMs + " ms"); }
        armWatchdog(c);
    }

    /** Puts the owner's level back (does nothing if nothing was borrowed). */
    static synchronized void restore(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.contains(PREF_SAVED)) { cancelWatchdog(c); return; }
        AudioManager am = audio(c);
        if (am == null) return;
        int was = p.getInt(PREF_SAVED, -1);
        if (was >= 0 && !set(am, was)) return;                 // could not (Do Not Disturb rules): keep the note and try again later
        p.edit().remove(PREF_SAVED).commit();
        cancelWatchdog(c);
        Log.i(TAG, "alarm volume restored to " + was);
    }

    private static boolean set(AudioManager am, int level) {
        try { am.setStreamVolume(AudioManager.STREAM_ALARM, level, 0); return true; }
        catch (Exception e) { return false; }
    }

    private static PendingIntent watchdog(Context c) {
        return PendingIntent.getBroadcast(c, 9, new Intent(c, RingReceiver.class).setAction(Cfg.ACT_RESTORE),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void armWatchdog(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            long at = SystemClock.elapsedRealtime() + WATCHDOG_MS;
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, watchdog(c));
            else am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, watchdog(c));
        } catch (Exception ignored) { /* the other restore paths still work */ }
    }

    private static void cancelWatchdog(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am != null) am.cancel(watchdog(c));
        } catch (Exception ignored) { /* ignore */ }
    }
}
