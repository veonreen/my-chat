package com.galaxyrelax.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Space;
import android.widget.TextView;

/**
 * Full-screen "Meteor shower is live!" screen. Shown over the lock screen and wakes the display.
 * Watch -> stops the chime, asks the phone to be unlocked, opens the app on its UNLOCK screen (the secret code is still needed).
 * Dismiss -> stops the chime.
 */
public class RingActivity extends Activity {
    private String id = "", ack = "";
    private boolean handled = false;

    private final BroadcastReceiver ended = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { finishAndRemoveTask(); }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            | WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON
            | (Build.VERSION.SDK_INT < 27 ? (WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD) : 0));
        Intent in = getIntent();
        id = str(in.getStringExtra(Cfg.EXTRA_ID)); ack = str(in.getStringExtra(Cfg.EXTRA_ACK));
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(ended, new IntentFilter(Cfg.ACT_ENDED), Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(ended, new IntentFilter(Cfg.ACT_ENDED));

        if (Cfg.ACT_ANSWER.equals(in.getAction())) { answer(); return; }                       // "Watch" on the heads-up notification
        if (!RingService.isRinging()) { finishAndRemoveTask(); return; }                          // stale screen: nothing is ringing
        buildUi();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (Cfg.ACT_ANSWER.equals(intent.getAction())) { id = str(intent.getStringExtra(Cfg.EXTRA_ID)); ack = str(intent.getStringExtra(Cfg.EXTRA_ACK)); answer(); }
    }

    @Override protected void onDestroy() { try { unregisterReceiver(ended); } catch (Exception ignored) { /* ignore */ } super.onDestroy(); }

    @Override public void onBackPressed() { /* not closed by Back: use Watch or Dismiss */ }

    private static String str(String s) { return s == null ? "" : s; }

    // ---------- actions ----------
    private void answer() {
        if (handled) return; handled = true;
        RingService.reply(this, id, ack, "answered");
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(Cfg.NOTIF_RING);
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (km != null && km.isKeyguardLocked() && Build.VERSION.SDK_INT >= 26) {
            km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override public void onDismissSucceeded() { openApp(); }
                @Override public void onDismissCancelled() { finishAndRemoveTask(); }
                @Override public void onDismissError() { openApp(); }
            });
        } else {
            openApp();
        }
    }

    private void decline() {
        if (handled) return; handled = true;
        RingService.reply(this, id, ack, "declined");
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(Cfg.NOTIF_RING);
        finishAndRemoveTask();
    }

    private void openApp() {
        // The web app opens on the decoy sky (it always does): the unlock code is still required. Nothing is bypassed.
        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        finishAndRemoveTask();
    }

    // ---------- UI (built in code: no layout files) ----------
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView pill(String label, boolean primary, View.OnClickListener l) {
        TextView t = new TextView(this);
        t.setText(label); t.setGravity(Gravity.CENTER); t.setTextSize(17); t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setTextColor(primary ? 0xFF14183A : 0xFFE9ECFA);
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
            primary ? new int[]{0xFFF1D58F, 0xFFD2A85A} : new int[]{0x26FFFFFF, 0x26FFFFFF});
        g.setCornerRadius(dp(30));
        if (!primary) g.setStroke(dp(1), 0x40FFFFFF);
        t.setBackground(g);
        t.setOnClickListener(l); t.setContentDescription(label); t.setClickable(true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(58));
        lp.setMargins(0, dp(primary ? 0 : 14), 0, 0);
        t.setLayoutParams(lp);
        return t;
    }

    private void buildUi() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT); w.setNavigationBarColor(Color.TRANSPARENT);
        FrameLayout root = new FrameLayout(this);
        root.addView(new MeteorView(this), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(dp(28), dp(96), dp(28), dp(52));

        TextView brand = new TextView(this);
        brand.setText("GALAXY RELAX"); brand.setTextColor(0xFFB9C0E6); brand.setTextSize(12); brand.setLetterSpacing(0.3f); brand.setGravity(Gravity.CENTER);
        col.addView(brand);

        Space top = new Space(this); col.addView(top, new LinearLayout.LayoutParams(1, 0, 1f));

        TextView title = new TextView(this);
        title.setText(Cfg.TXT_RING); title.setTextColor(0xFFFFFFFF); title.setTextSize(32); title.setTypeface(Typeface.DEFAULT_BOLD); title.setGravity(Gravity.CENTER);
        title.setShadowLayer(dp(14), 0, 0, 0xAA9CB4FF);
        col.addView(title);
        TextView sub = new TextView(this);
        sub.setText(Cfg.TXT_SUB); sub.setTextColor(0xFFD6DAF2); sub.setTextSize(17); sub.setGravity(Gravity.CENTER);
        sub.setPadding(0, dp(10), 0, 0);
        col.addView(sub);

        Space mid = new Space(this); col.addView(mid, new LinearLayout.LayoutParams(1, 0, 1.3f));

        col.addView(pill("Watch", true, v -> answer()));
        col.addView(pill("Dismiss", false, v -> decline()));
        root.addView(col, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        title.setAlpha(0f); title.setTranslationY(dp(14)); sub.setAlpha(0f);
        title.animate().alpha(1f).translationY(0).setDuration(700).start();
        sub.animate().alpha(1f).setStartDelay(250).setDuration(700).start();
    }
}
