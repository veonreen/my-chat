package com.galaxyrelax.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * The challenge alert ("Your daily challenge ends soon!"). Started by the FCM message (data-only, high priority), so it works with the phone locked, asleep or the app killed.
 *  - Foreground service with an ALARM-category notification + full-screen intent: Play / Later.
 *    (The service TYPE is mediaPlayback because Android has no "alarm" type; the sound itself is an ALARM, see ALARM_SOUND.)
 *  - Plays the tone in a loop on the ALARM stream (sounds even in silent mode). The alarm volume and the player climb to full in 20 s
 *    (RampPlan); the owner's alarm volume is given back afterwards (AlarmVolume).
 *  - Strong repeating vibration. Wakes the screen. Stops by itself after 45 s, or on Play / Later / "stop" from the server.
 */
public class RingService extends Service {
    private static final String TAG = "BsAlert";
    private static volatile RingService instance;

    /** Everything audible is declared as an alarm: ALARM stream, never media or notification. */
    private static final AudioAttributes ALARM_SOUND = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();

    private final Handler main = new Handler(Looper.getMainLooper());
    private String ringId = "", ack = "";
    private boolean active = false;
    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wake, screen;
    private AudioFocusRequest focus;
    private int startLevel = -1;
    private long startedAt;

    // ---------- entry points ----------
    static void start(Context c, String id, String ack) {
        Intent i = new Intent(c, RingService.class).setAction(Cfg.ACT_START).putExtra(Cfg.EXTRA_ID, id).putExtra(Cfg.EXTRA_ACK, ack);
        try { ContextCompat.startForegroundService(c, i); }
        catch (Exception e) { Log.w(TAG, "the phone refused to start the alert", e); Notif.missed(c); }
    }

    /** "Test on lock screen": the alert of this phone alone, a few seconds from now, so the owner has time to lock it. */
    static void testLater(Context c, int seconds) {
        Intent i = new Intent(c, RingService.class).setAction(Cfg.ACT_TEST_LATER).putExtra(Cfg.EXTRA_SECONDS, seconds);
        ContextCompat.startForegroundService(c, i);
    }

    /** The server (or a reply from another phone) says this ring is over. */
    static void stopRing(Context c, @Nullable String id) {
        RingService s = instance;
        if (s != null && (id == null || id.isEmpty() || id.equals(s.ringId))) s.finish(false);
    }

    static boolean isRinging() { return instance != null && instance.active; }

    /** {id, ack} of the alert that sounds right now, or null. */
    @Nullable static String[] current() {
        RingService s = instance;
        return s != null && s.active ? new String[]{s.ringId, s.ack} : null;
    }

    // ---------- lifecycle ----------
    @Override public void onCreate() { super.onCreate(); instance = this; }

    @Override public void onDestroy() { cleanup(); if (instance == this) instance = null; super.onDestroy(); }

    @Nullable @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && Cfg.ACT_TEST_LATER.equals(intent.getAction())) { waitThenTest(intent.getIntExtra(Cfg.EXTRA_SECONDS, 10)); return START_NOT_STICKY; }
        String id = intent != null ? intent.getStringExtra(Cfg.EXTRA_ID) : null;
        String a = intent != null ? intent.getStringExtra(Cfg.EXTRA_ACK) : null;
        begin(id == null ? "" : id, a == null ? "" : a);
        return START_NOT_STICKY;
    }

    private void foreground(int notifId, Notification n) {
        if (Build.VERSION.SDK_INT >= 29) ServiceCompat.startForeground(this, notifId, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(notifId, n);
    }

    private void waitThenTest(int seconds) {
        if (active) { foreground(Cfg.NOTIF_RING, buildNotification(ringId, ack)); return; }
        int s = Math.max(3, Math.min(60, seconds));
        Notif.ensureChannels(this);
        foreground(Cfg.NOTIF_WAIT, new NotificationCompat.Builder(this, Cfg.CH_STAR)
            .setSmallIcon(R.drawable.ic_stat_star).setContentTitle(Cfg.APP_NAME).setContentText("Test alert in " + s + " seconds")
            .setSilent(true).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build());
        acquireWake();
        main.removeCallbacksAndMessages(null);
        main.postDelayed(() -> begin("test-" + SystemClock.elapsedRealtime(), ""), s * 1000L);
    }

    private void begin(String id, String a) {
        // must be called quickly after startForegroundService(), even if we end up ignoring the start
        foreground(Cfg.NOTIF_RING, buildNotification(id, a));
        if (id.isEmpty()) { if (!active) stopSelf(); return; }
        if (active && id.equals(ringId)) return;                        // same ring twice
        if (active) endSound();                                          // a newer ring replaces the old one
        main.removeCallbacksAndMessages(null);
        ringId = id; ack = a; active = true; startedAt = SystemClock.elapsedRealtime();

        acquireWake();
        startLevel = AlarmVolume.begin(this);
        startTone();
        startVibration();
        ramp();
        showScreen(id, a);
        main.postDelayed(this::wakeScreen, 800);                          // after the system has seen the notification with the screen still off
        Ack.send(ack, "seen");                                            // the caller sees "Seen"
        main.postDelayed(() -> finish(true), Cfg.RING_MS);                // nobody answered
        Log.i(TAG, "alert started");
    }

    // ---------- notification + screen ----------
    private Intent screenIntent(String id, String a) {
        return new Intent(this, RingActivity.class).putExtra(Cfg.EXTRA_ID, id).putExtra(Cfg.EXTRA_ACK, a)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
    }

    private PendingIntent fullScreenIntent(String id, String a) {
        return PendingIntent.getActivity(this, 1, screenIntent(id, a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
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
        return new NotificationCompat.Builder(this, Cfg.CH_RING)
            .setSmallIcon(R.drawable.ic_stat_star)
            .setContentTitle(Cfg.TXT_RING)
            .setContentText(Cfg.TXT_SUB)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOngoing(true)
            .setAutoCancel(false)
            .setTimeoutAfter(Cfg.RING_MS + 3000)
            .setFullScreenIntent(fullScreenIntent(id, a), true)
            .setContentIntent(fullScreenIntent(id, a))
            .addAction(0, "Play", answer)
            .addAction(0, "Later", decline)
            .build();
    }

    /**
     * With the screen off or locked the full-screen intent opens the alert. While the phone is in use Android only shows a banner,
     * unless the app itself is showing or the owner allowed "display over other apps": then the alert screen is opened directly.
     */
    private void showScreen(String id, String a) {
        if (!Notif.appVisible && !Settings.canDrawOverlays(this)) return;
        try { startActivity(screenIntent(id, a)); }
        catch (Exception e) { Log.w(TAG, "could not open the alert screen", e); }
    }

    // ---------- sound / vibration / wake ----------
    private void acquireWake() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            if (wake == null) { wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "galaxyrelax:ring"); wake.setReferenceCounted(false); }
            wake.acquire(Cfg.RING_MS + 65_000);
        } catch (Exception ignored) { /* best effort */ }
    }

    @SuppressWarnings("deprecation")
    private void wakeScreen() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            if (screen == null) {
                screen = pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE, "galaxyrelax:ringscreen");
                screen.setReferenceCounted(false);
            }
            screen.acquire(10_000);
        } catch (Exception ignored) { /* the alert screen turns the display on as well */ }
    }

    private void startTone() {
        stopTone();
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am != null && Build.VERSION.SDK_INT >= 26) {              // pauses music/video while the alert sounds
                focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ALARM_SOUND).build();
                am.requestAudioFocus(focus);
            }
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(ALARM_SOUND);                           // before prepare(): this decides the stream
            AssetFileDescriptor afd = getResources().openRawResourceFd(R.raw.forget_me_not_alert);
            mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            mp.setLooping(true);
            mp.setVolume(RampPlan.GAIN_FROM, RampPlan.GAIN_FROM);
            mp.prepare();
            mp.start();
            player = mp;
        } catch (Exception e) {
            Log.w(TAG, "tone could not start", e);
            player = null;
        }
    }

    /** Both ramps (alarm volume in 2 s steps, player gain smoothly), full at 20 s. */
    private void ramp() {
        main.post(new Runnable() {
            private long lastStep = -1;
            @Override public void run() {
                if (!active) return;
                long t = SystemClock.elapsedRealtime() - startedAt;
                if (t / RampPlan.STEP_MS != lastStep) { lastStep = t / RampPlan.STEP_MS; AlarmVolume.step(RingService.this, startLevel, t); }
                MediaPlayer mp = player;
                if (mp != null) { float v = RampPlan.gain(t); try { mp.setVolume(v, v); } catch (Exception ignored) { /* released */ } }
                main.postDelayed(this, 200);                              // keeps going after 20 s: the watchdog stays armed
            }
        });
    }

    private void stopTone() {
        MediaPlayer mp = player; player = null;
        if (mp != null) { try { mp.stop(); } catch (Exception ignored) { /* ignore */ } try { mp.release(); } catch (Exception ignored) { /* ignore */ } }
        if (focus != null && Build.VERSION.SDK_INT >= 26) {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am != null) am.abandonAudioFocusRequest(focus);
            focus = null;
        }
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
            long[] pattern = {0, 1000, 250, 1000, 250, 1500, 400};
            if (Build.VERSION.SDK_INT >= 26) {
                VibrationEffect effect = VibrationEffect.createWaveform(pattern, new int[]{0, 255, 0, 255, 0, 255, 0}, 0);   // full strength, repeats until cancelled
                if (Build.VERSION.SDK_INT >= 33) vibrator.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM));
                else vibrator.vibrate(effect, ALARM_SOUND);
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
        AlarmVolume.restore(this);
        startLevel = -1;
        try { if (screen != null && screen.isHeld()) screen.release(); } catch (Exception ignored) { /* ignore */ }
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception ignored) { /* ignore */ }
    }

    private void cleanup() { endSound(); active = false; }

    /** @param missed true when the 45 seconds ran out with no answer (a quiet "missed" note is left). */
    void finish(boolean missed) {
        if (!active) { main.removeCallbacksAndMessages(null); stopSelf(); return; }
        active = false;
        endSound();
        sendBroadcast(new Intent(Cfg.ACT_ENDED).setPackage(getPackageName()));      // closes the full-screen alert screen
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        if (missed) Notif.missed(this);
        stopSelf();
        Log.i(TAG, "alert ended" + (missed ? " (missed)" : ""));
    }

    /** Play / Later pressed on the notification or the alert screen. */
    static void reply(Context c, String id, String ack, String state) {
        Ack.send(ack, state);
        stopRing(c, id);
    }
}
