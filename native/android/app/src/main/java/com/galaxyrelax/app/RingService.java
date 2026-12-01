package com.galaxyrelax.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * The wake-up call. Started by the FCM message (data-only, high priority), so it works with the phone locked, asleep or the app killed.
 *  - Foreground service (type phoneCall) with a full-screen CallStyle notification: Answer / Decline.
 *  - Plays the "star" tone in a loop on the ALARM stream (rings even in silent mode), soft at first, full volume after 10 s.
 *  - Strong repeating vibration. Wakes the screen. Stops by itself after 45 s, or on Answer / Decline / "stop" from the server.
 */
public class RingService extends Service {
    private static volatile RingService instance;

    private final Handler main = new Handler(Looper.getMainLooper());
    private String ringId = "", ack = "";
    private boolean active = false;
    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wake;
    private AudioManager audio;
    private int savedAlarmVol = -1;
    private long startedAt;

    // ---------- entry points ----------
    static void start(Context c, String id, String ack) {
        Intent i = new Intent(c, RingService.class).setAction(Cfg.ACT_START).putExtra(Cfg.EXTRA_ID, id).putExtra(Cfg.EXTRA_ACK, ack);
        ContextCompat.startForegroundService(c, i);
    }

    /** The server (or a reply from another phone) says this ring is over. */
    static void stopRing(Context c, @Nullable String id) {
        RingService s = instance;
        if (s != null && (id == null || id.isEmpty() || id.equals(s.ringId))) s.finish(false);
    }

    static boolean isRinging() { return instance != null && instance.active; }

    // ---------- lifecycle ----------
    @Override public void onCreate() { super.onCreate(); instance = this; }

    @Override public void onDestroy() { cleanup(); if (instance == this) instance = null; super.onDestroy(); }

    @Nullable @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String id = intent != null ? intent.getStringExtra(Cfg.EXTRA_ID) : null;
        String a = intent != null ? intent.getStringExtra(Cfg.EXTRA_ACK) : null;
        Notification n = buildNotification(id == null ? "" : id, a == null ? "" : a);
        // must be called quickly after startForegroundService(), even if we end up ignoring the start
        if (Build.VERSION.SDK_INT >= 29) ServiceCompat.startForeground(this, Cfg.NOTIF_RING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL);
        else startForeground(Cfg.NOTIF_RING, n);

        if (id == null || id.isEmpty()) { stopSelf(); return START_NOT_STICKY; }
        if (active && id.equals(ringId)) return START_NOT_STICKY;      // same ring twice
        if (active) endSound();                                         // a newer ring replaces the old one
        ringId = id; ack = a == null ? "" : a; active = true; startedAt = System.currentTimeMillis();

        Notif.ensureChannels(this);
        acquireWake();
        raiseAlarmVolume();
        startTone();
        startVibration();
        Ack.send(ack, "seen");                                          // the caller sees "Seen"
        main.removeCallbacksAndMessages(null);
        main.postDelayed(() -> finish(true), Cfg.RING_MS);              // nobody answered
        return START_NOT_STICKY;
    }

    // ---------- notification ----------
    private PendingIntent fullScreenIntent(String id, String a) {
        Intent i = new Intent(this, RingActivity.class).putExtra(Cfg.EXTRA_ID, id).putExtra(Cfg.EXTRA_ACK, a)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        return PendingIntent.getActivity(this, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification(String id, String a) {
        Notif.ensureChannels(this);
        PendingIntent answer = PendingIntent.getActivity(this, 2,
            new Intent(this, RingActivity.class).setAction(Cfg.ACT_ANSWER).putExtra(Cfg.EXTRA_ID, id).putExtra(Cfg.EXTRA_ACK, a)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent decline = PendingIntent.getBroadcast(this, 3,
            new Intent(this, RingReceiver.class).setAction(Cfg.ACT_DECLINE).putExtra(Cfg.EXTRA_ID, id).putExtra(Cfg.EXTRA_ACK, a),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Person caller = new Person.Builder().setName("Your star").setImportant(true).build();
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, Cfg.CH_RING)
            .setSmallIcon(R.drawable.ic_stat_star)
            .setContentTitle(Cfg.APP_NAME)
            .setContentText(Cfg.TXT_RING)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setOnlyAlertOnce(true)
            .setTimeoutAfter(Cfg.RING_MS + 3000)
            .setFullScreenIntent(fullScreenIntent(id, a), true)
            .setContentIntent(fullScreenIntent(id, a))
            .setStyle(NotificationCompat.CallStyle.forIncomingCall(caller, decline, answer));
        return b.build();
    }

    // ---------- sound / vibration / wake ----------
    private void acquireWake() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            if (wake == null) wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "galaxyrelax:ring");
            if (!wake.isHeld()) wake.acquire(Cfg.RING_MS + 5000);
        } catch (Exception ignored) { /* best effort */ }
    }

    /** The ring plays on the alarm stream: make sure it is loud enough to wake someone (restored afterwards). */
    private void raiseAlarmVolume() {
        try {
            audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (audio == null) return;
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), cur = audio.getStreamVolume(AudioManager.STREAM_ALARM);
            int want = Math.max(cur, Math.round(max * 0.8f));
            if (savedAlarmVol < 0) savedAlarmVol = cur;
            if (want != cur) audio.setStreamVolume(AudioManager.STREAM_ALARM, want, 0);
        } catch (Exception ignored) { /* e.g. Do-not-disturb policy: play at the current volume */ }
    }

    private void restoreAlarmVolume() {
        try {
            if (audio != null && savedAlarmVol >= 0) audio.setStreamVolume(AudioManager.STREAM_ALARM, savedAlarmVol, 0);
        } catch (Exception ignored) { /* ignore */ }
        savedAlarmVol = -1;
    }

    private void startTone() {
        stopTone();
        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            AssetFileDescriptor afd = getResources().openRawResourceFd(R.raw.star_ring);
            mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            mp.setLooping(true);
            mp.setVolume(0.08f, 0.08f);
            mp.prepare();
            mp.start();
            player = mp;
            rampVolume();
        } catch (Exception e) {
            player = null;
        }
    }

    /** Soft -> full over 10 seconds, so a sleeper is not shocked but is surely awake at the end. */
    private void rampVolume() {
        final Runnable step = new Runnable() {
            @Override public void run() {
                MediaPlayer mp = player;
                if (mp == null || !active) return;
                float t = Math.min(1f, (System.currentTimeMillis() - startedAt) / (float) Cfg.RAMP_MS);
                float v = 0.08f + 0.92f * t;
                try { mp.setVolume(v, v); } catch (Exception ignored) { return; }
                if (t < 1f) main.postDelayed(this, 150);
            }
        };
        main.post(step);
    }

    private void stopTone() {
        MediaPlayer mp = player; player = null;
        if (mp != null) { try { mp.stop(); } catch (Exception ignored) { /* ignore */ } try { mp.release(); } catch (Exception ignored) { /* ignore */ } }
    }

    private void startVibration() {
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long[] pattern = {0, 800, 300, 800, 300, 1200, 600};
            if (Build.VERSION.SDK_INT >= 26) {
                int[] amp = {0, 255, 0, 255, 0, 255, 0};
                AudioAttributes aa = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, amp, 0), aa);   // repeat from the start until cancelled
            } else {
                vibrator.vibrate(pattern, 0);
            }
        } catch (Exception ignored) { /* no vibrator */ }
    }

    // ---------- ending ----------
    private void endSound() {
        main.removeCallbacksAndMessages(null);
        stopTone();
        try { if (vibrator != null) vibrator.cancel(); } catch (Exception ignored) { /* ignore */ }
        restoreAlarmVolume();
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception ignored) { /* ignore */ }
    }

    private void cleanup() { endSound(); active = false; }

    /** @param missed true when the 45 seconds ran out with no answer (a quiet "missed" note is left). */
    void finish(boolean missed) {
        if (!active) { stopSelf(); return; }
        active = false;
        endSound();
        sendBroadcast(new Intent(Cfg.ACT_ENDED).setPackage(getPackageName()));      // closes the full-screen call screen
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        if (missed) Notif.missed(this);
        stopSelf();
    }

    /** Answer / decline pressed on the notification or the call screen. */
    static void reply(Context c, String id, String ack, String state) {
        Ack.send(ack, state);
        stopRing(c, id);
    }
}
