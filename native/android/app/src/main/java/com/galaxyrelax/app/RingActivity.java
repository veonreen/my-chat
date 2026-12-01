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
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Full-screen "call" screen. Shown over the lock screen and wakes the display.
 * Answer -> stops the ring, asks the phone to be unlocked, opens the app on its UNLOCK screen (the secret code is still needed).
 * Decline -> stops the ring.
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

        if (Cfg.ACT_ANSWER.equals(in.getAction())) { answer(); return; }                       // "Answer" on the heads-up notification
        if (!RingService.isRinging()) { finishAndRemoveTask(); return; }                          // stale screen: nothing is ringing
        buildUi();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (Cfg.ACT_ANSWER.equals(intent.getAction())) { id = str(intent.getStringExtra(Cfg.EXTRA_ID)); ack = str(intent.getStringExtra(Cfg.EXTRA_ACK)); answer(); }
    }

    @Override protected void onDestroy() { try { unregisterReceiver(ended); } catch (Exception ignored) { /* ignore */ } super.onDestroy(); }

    @Override public void onBackPressed() { /* a call screen is not closed by Back: use Answer or Decline */ }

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

    private TextView circle(String glyph, int color) {
        TextView t = new TextView(this);
        t.setText(glyph); t.setTextSize(30); t.setTextColor(Color.WHITE); t.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(color);
        t.setBackground(g);
        t.setLayoutParams(new LinearLayout.LayoutParams(dp(76), dp(76)));
        return t;
    }

    private LinearLayout action(String glyph, int color, String label, View.OnClickListener l) {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.addView(circle(glyph, color));
        TextView lb = new TextView(this);
        lb.setText(label); lb.setTextColor(Color.WHITE); lb.setTextSize(14); lb.setTypeface(Typeface.DEFAULT_BOLD); lb.setPadding(0, dp(8), 0, 0);
        col.addView(lb);
        col.setOnClickListener(l);
        col.setContentDescription(label);
        return col;
    }

    private void buildUi() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT); w.setNavigationBarColor(Color.TRANSPARENT);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL); root.setGravity(Gravity.CENTER);
        root.setPadding(dp(24), dp(48), dp(24), dp(56));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF243A63, 0xFF131937, 0xFF090C1C});
        root.setBackground(bg);

        TextView orb = new TextView(this);
        orb.setText("🌙"); orb.setTextSize(54); orb.setGravity(Gravity.CENTER);
        GradientDrawable og = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{0xFF2FB6A6, 0xFFC9A55C}); og.setShape(GradientDrawable.OVAL);
        orb.setBackground(og);
        orb.setLayoutParams(new LinearLayout.LayoutParams(dp(130), dp(130)));
        root.addView(orb);

        TextView title = new TextView(this);
        title.setText(Cfg.TXT_RING); title.setTextColor(0xFFF4EFE6); title.setTextSize(26); title.setTypeface(Typeface.DEFAULT_BOLD); title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(28), 0, dp(6));
        root.addView(title);
        TextView sub = new TextView(this);
        sub.setText("Answer to wake up"); sub.setTextColor(0xFFCFD3E6); sub.setTextSize(15); sub.setGravity(Gravity.CENTER);
        root.addView(sub);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER);
        row.setPadding(0, dp(60), 0, 0);
        LinearLayout dec = action("✕", 0xFFD0453F, "Decline", v -> decline());
        LinearLayout ans = action("☎", 0xFF34B36A, "Answer", v -> answer());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(26), 0, dp(26), 0);
        row.addView(dec, lp); row.addView(ans, lp);
        root.addView(row);
        setContentView(root);
    }
}
