package com.galaxyrelax.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

import java.lang.ref.WeakReference;
import java.util.Locale;

/** The web app (Settings, setup steps) talks to the phone through this plugin. */
@CapacitorPlugin(
    name = "GalaxyRing",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class GalaxyRingPlugin extends Plugin {
    private static WeakReference<GalaxyRingPlugin> live = new WeakReference<>(null);

    @Override public void load() { live = new WeakReference<>(this); Notif.ensureChannels(getContext()); }

    /** Called by the FCM service when Google gives this phone a new address. */
    static void tokenRefreshed(String token) {
        GalaxyRingPlugin p = live.get();
        if (p != null) { JSObject o = new JSObject(); o.put("token", token); p.notifyListeners("tokenRefresh", o); }
    }

    private Context ctx() { return getContext(); }

    // ---------- FCM address ----------
    @PluginMethod public void getToken(final PluginCall call) {
        try { FirebaseApp.getInstance(); } catch (IllegalStateException e) { call.reject("firebase_off"); return; }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (task.isSuccessful() && task.getResult() != null) {
                ctx().getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE).edit().putString(Cfg.PREF_TOKEN, task.getResult()).apply();
                JSObject o = new JSObject(); o.put("token", task.getResult()); call.resolve(o);
            } else {
                call.reject("token_failed");
            }
        });
    }

    /** Log out: throw this phone's alert address away, silence it and empty the secure storage. */
    @PluginMethod public void forget(final PluginCall call) {
        final Context c = ctx();
        RingService.stopRing(c, null);
        NotificationManagerCompat.from(c).cancelAll();
        c.getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE).edit().remove(Cfg.PREF_TOKEN).apply();
        SecureStore.clear(c);
        try { FirebaseApp.getInstance(); } catch (IllegalStateException e) { call.resolve(); return; }
        FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener(task -> call.resolve());
    }

    // ---------- the sign-in of this phone, sealed by the Android Keystore ----------
    @PluginMethod public void secureSet(PluginCall call) {
        String v = call.getString("value", "");
        if (v == null || v.isEmpty() || v.length() > 4096) { call.reject("bad_value"); return; }
        try { SecureStore.put(ctx(), v); call.resolve(); }
        catch (Exception e) { call.reject("secure_failed"); }
    }

    @PluginMethod public void secureGet(PluginCall call) {
        JSObject o = new JSObject(); o.put("value", SecureStore.get(ctx())); call.resolve(o);
    }

    @PluginMethod public void secureClear(PluginCall call) { SecureStore.clear(ctx()); call.resolve(); }

    // ---------- what is set up? ----------
    @PluginMethod public void checkSetup(PluginCall call) {
        Context c = ctx();
        Notif.ensureChannels(c);
        boolean allowed = NotificationManagerCompat.from(c).areNotificationsEnabled(), notif = allowed;
        if (notif && Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            NotificationChannel ch = nm != null ? nm.getNotificationChannel(Cfg.CH_RING) : null;
            // below "high" Android never opens a full-screen alert
            if (ch != null && ch.getImportance() < NotificationManager.IMPORTANCE_HIGH) notif = false;
        }
        boolean fullScreen = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            fullScreen = nm != null && nm.canUseFullScreenIntent();
        }
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        boolean battery = pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName());
        JSObject o = new JSObject();
        o.put("notifications", notif); o.put("fullScreen", fullScreen); o.put("battery", battery);
        o.put("brand", brand()); o.put("sdk", Build.VERSION.SDK_INT);
        o.put("allowed", allowed);
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am != null) { o.put("alarmVolume", am.getStreamVolume(AudioManager.STREAM_ALARM)); o.put("alarmMax", am.getStreamMaxVolume(AudioManager.STREAM_ALARM)); }
        o.put("overlay", Settings.canDrawOverlays(c));
        NotificationManager policy = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        o.put("dnd", policy != null && policy.isNotificationPolicyAccessGranted());
        call.resolve(o);
    }

    private static String brand() {
        String m = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.ROOT);
        if (m.contains("realme")) return "realme";
        if (m.contains("oneplus")) return "oneplus";
        if (m.contains("oppo")) return "oppo";
        if (m.contains("xiaomi") || m.contains("redmi") || m.contains("poco")) return "xiaomi";
        if (m.contains("vivo") || m.contains("iqoo")) return "vivo";
        if (m.contains("samsung")) return "samsung";
        return "other";
    }

    // ---------- permissions / settings screens ----------
    @PluginMethod public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notifPermResult");
        } else {
            JSObject o = new JSObject(); o.put("granted", NotificationManagerCompat.from(ctx()).areNotificationsEnabled()); call.resolve(o);
        }
    }

    @PermissionCallback private void notifPermResult(PluginCall call) {
        JSObject o = new JSObject(); o.put("granted", NotificationManagerCompat.from(ctx()).areNotificationsEnabled()); call.resolve(o);
    }

    private Uri me() { return Uri.parse("package:" + ctx().getPackageName()); }

    private Intent notificationSettings() { return new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx().getPackageName()); }

    private Intent appInfo() { return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me()); }

    /** Android 14+: the exact "full-screen notifications" switch of this app. */
    @PluginMethod public void openFullScreenSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 34) goFirst(call, new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, me()), notificationSettings(), appInfo());
        else goFirst(call, notificationSettings(), appInfo());
    }

    /** The "Challenge alerts" channel: its Lock screen / Banner switches live here. */
    @PluginMethod public void openChannelSettings(PluginCall call) {
        Notif.ensureChannels(ctx());
        if (Build.VERSION.SDK_INT >= 26) goFirst(call, new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, ctx().getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID, Cfg.CH_RING), notificationSettings(), appInfo());
        else goFirst(call, appInfo());
    }

    @PluginMethod public void openOverlaySettings(PluginCall call) {
        goFirst(call, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, me()), new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION), appInfo());
    }

    @PluginMethod public void openDndSettings(PluginCall call) { goFirst(call, new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS), appInfo()); }

    @PluginMethod public void openSoundSettings(PluginCall call) { goFirst(call, new Intent(Settings.ACTION_SOUND_SETTINGS), new Intent(Settings.ACTION_SETTINGS)); }

    /** The alert of this phone alone, in a few seconds (time to lock it). */
    @PluginMethod public void testLater(PluginCall call) {
        Integer s = call.getInt("seconds", 10);
        try { RingService.testLater(ctx(), s == null ? 10 : s); call.resolve(); }
        catch (Exception e) { call.reject("not_available"); }
    }

    @PluginMethod public void requestBatteryExemption(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx().getPackageName()));
        if (!go(call, i, false)) go(call, new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), true);
    }

    @PluginMethod public void openAppSettings(PluginCall call) { goFirst(call, appInfo()); }

    /** Brand "auto-launch" screens have no public API: try the known ones, else the app's info page. */
    @PluginMethod public void openAutoStartSettings(PluginCall call) {
        String[][] known = {
            {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},      // realme / OPPO / newer OnePlus
            {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
            {"com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"},
            {"com.oplus.safecenter", "com.oplus.safecenter.startupapp.view.StartupAppListActivity"},
            {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
            {"com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"},          // older OnePlus
            {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
            {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
            {"com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"},
        };
        for (String[] k : known) {
            try {
                // just try: asking first (resolveActivity) says "no" for other apps' screens on Android 11+
                ctx().startActivity(new Intent().setComponent(new ComponentName(k[0], k[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                JSObject o = new JSObject(); o.put("opened", "brand"); call.resolve(o);
                return;
            } catch (Exception ignored) { /* not on this phone: try the next one */ }
        }
        goFirst(call, appInfo());
    }

    /** Opens the first of these screens that this phone has. */
    private void goFirst(PluginCall call, Intent... choices) {
        for (Intent i : choices) {
            try { ctx().startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve(); return; }
            catch (Exception ignored) { /* try the next one */ }
        }
        call.reject("not_available");
    }

    private boolean go(PluginCall call, Intent i, boolean resolve) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx().startActivity(i);
            if (resolve) call.resolve();
            else { JSObject o = new JSObject(); o.put("opened", true); call.resolve(o); }
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            if (resolve) call.reject("not_available");
            return false;
        }
    }

    // ---------- the quiet "new star" alert switch ----------
    @PluginMethod public void setStarAlerts(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        ctx().getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE).edit().putBoolean(Cfg.PREF_STAR_ON, on).apply();
        call.resolve();
    }

    @PluginMethod public void getStarAlerts(PluginCall call) {
        SharedPreferences p = ctx().getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE);
        JSObject o = new JSObject(); o.put("on", p.getBoolean(Cfg.PREF_STAR_ON, true)); call.resolve(o);
    }

    /** The app came to the front: stop any ring still going (the person is here). */
    @PluginMethod public void stopRing(PluginCall call) { RingService.stopRing(ctx(), null); call.resolve(); }

    /** The page has drawn the sky: remove the privacy cover (and remember the theme colour for next time). */
    @PluginMethod public void coverOff(PluginCall call) { MainActivity.coverOff(call.getString("theme")); call.resolve(); }
}
