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
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.Space;
import android.widget.TextView;

/**
 * Full-screen "Your daily challenge ends soon!" screen with Kiko. Shown over the lock screen and wakes the display.
 * Play -> stops the chime, asks the phone to be unlocked, opens the app on its UNLOCK screen (the secret code is still needed).
 * Later -> stops the chime.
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

        if (Cfg.ACT_ANSWER.equals(in.getAction())) { answer(); return; }                       // "Play" on the heads-up notification
        if (!RingService.isRinging()) { finishAndRemoveTask(); return; }                          // stale screen: nothing is ringing
        buildUi();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (Cfg.ACT_ANSWER.equals(intent.getAction())) { id = str(intent.getStringExtra(Cfg.EXTRA_ID)); ack = str(intent.getStringExtra(Cfg.EXTRA_ACK)); answer(); }
    }

    @Override protected void onDestroy() { try { unregisterReceiver(ended); } catch (Exception ignored) { /* ignore */ } super.onDestroy(); }

    @Override public void onBackPressed() { /* not closed by Back: use Play or Later */ }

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
        // The web app opens on the game (it always does): the unlock code is still required. Nothing is bypassed.
        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        finishAndRemoveTask();
    }

    // ---------- UI (built in code: no layout files) ----------
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView pill(String label, boolean primary, View.OnClickListener l) {
        TextView t = new TextView(this);
        t.setText(label); t.setGravity(Gravity.CENTER); t.setTextSize(primary ? 16 : 14); t.setTypeface(primary ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        t.setTextColor(primary ? 0xFFFFFFFF : (dark ? 0xFFA9A8B8 : 0xFF6B6A75));
        GradientDrawable g = new GradientDrawable();
        g.setColor(primary ? 0xFFE8742A : 0x00000000);
        g.setCornerRadius(dp(16));
        t.setBackground(g);
        t.setOnClickListener(l); t.setContentDescription(label); t.setClickable(true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(primary ? 56 : 48));
        lp.setMargins(0, dp(primary ? 0 : 8), 0, 0);
        t.setLayoutParams(lp);
        return t;
    }

    private boolean dark = false;

    private void buildUi() {
        dark = (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        int paper = dark ? 0xFF14152B : 0xFFF6F2EA, ink = dark ? 0xFFF2EDE4 : 0xFF1C1E3A, muted = dark ? 0xFFA9A8B8 : 0xFF6B6A75;
        Window w = getWindow();
        w.setStatusBarColor(paper); w.setNavigationBarColor(paper);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(paper);

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(dp(24), dp(72), dp(24), dp(40));

        Space top = new Space(this); col.addView(top, new LinearLayout.LayoutParams(1, 0, 1f));

        ImageView kiko = new ImageView(this);
        kiko.setImageResource(R.drawable.kiko_alert); kiko.setAdjustViewBounds(true); kiko.setContentDescription(null);
        col.addView(kiko, new LinearLayout.LayoutParams(dp(176), dp(176)));

        TextView brand = new TextView(this);
        brand.setText("BRAINSKILLZ"); brand.setTextColor(muted); brand.setTextSize(12); brand.setLetterSpacing(0.14f); brand.setGravity(Gravity.CENTER);
        brand.setPadding(0, dp(24), 0, 0);
        col.addView(brand);

        TextView title = new TextView(this);
        title.setText(Cfg.TXT_RING); title.setTextColor(ink); title.setTextSize(30); title.setTypeface(Typeface.SERIF, Typeface.BOLD); title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(12), 0, 0);
        col.addView(title);
        TextView sub = new TextView(this);
        sub.setText(Cfg.TXT_SUB); sub.setTextColor(muted); sub.setTextSize(16); sub.setGravity(Gravity.CENTER);
        sub.setPadding(0, dp(12), 0, 0);
        col.addView(sub);

        Space mid = new Space(this); col.addView(mid, new LinearLayout.LayoutParams(1, 0, 1.2f));

        col.addView(pill("Play", true, v -> answer()));
        col.addView(pill("Later", false, v -> decline()));
        root.addView(col, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        kiko.setAlpha(0f); kiko.setTranslationY(dp(16)); title.setAlpha(0f); sub.setAlpha(0f);
        kiko.animate().alpha(1f).translationY(0).setDuration(420).setInterpolator(new android.view.animation.OvershootInterpolator(0.9f)).start();
        title.animate().alpha(1f).setStartDelay(150).setDuration(320).start();
        sub.animate().alpha(1f).setStartDelay(260).setDuration(320).start();
    }
}
