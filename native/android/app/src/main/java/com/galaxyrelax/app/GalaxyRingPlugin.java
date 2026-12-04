package com.galaxyrelax.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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
        boolean notif = NotificationManagerCompat.from(c).areNotificationsEnabled();
        if (notif && Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            NotificationChannel ch = nm != null ? nm.getNotificationChannel(Cfg.CH_RING) : null;
            if (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE) notif = false;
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

    @PluginMethod public void openFullScreenSettings(PluginCall call) {
        Intent i = Build.VERSION.SDK_INT >= 34
            ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + ctx().getPackageName()))
            : new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx().getPackageName());
        go(call, i, true);
    }

    @PluginMethod public void requestBatteryExemption(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx().getPackageName()));
        if (!go(call, i, false)) go(call, new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), true);
    }

    @PluginMethod public void openAppSettings(PluginCall call) {
        go(call, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx().getPackageName())), true);
    }

    /** Brand "auto-start" / background screens have no public API: try the known ones, else the app's info page. */
    @PluginMethod public void openAutoStartSettings(PluginCall call) {
        String[][] known = {
            {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
            {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
            {"com.oplus.battery", "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"},
            {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
            {"com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"},
            {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
            {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
            {"com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"},
        };
        for (String[] k : known) {
            try {
                Intent i = new Intent().setComponent(new ComponentName(k[0], k[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (i.resolveActivity(ctx().getPackageManager()) == null) continue;
                ctx().startActivity(i);
                JSObject o = new JSObject(); o.put("opened", "brand"); call.resolve(o);
                return;
            } catch (Exception ignored) { /* try the next one */ }
        }
        go(call, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx().getPackageName())), true);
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
