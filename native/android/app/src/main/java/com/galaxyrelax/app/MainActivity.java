package com.galaxyrelax.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.FrameLayout;

import com.getcapacitor.BridgeActivity;

/**
 * Privacy layer of the app shell:
 *  1. FLAG_SECURE: the app switcher (Recents) shows nothing, and screenshots / screen recording are blocked.
 *  2. A native "sky" cover is put over the WebView the moment the app leaves the screen (onPause) and stays there when it comes
 *     back, until the web page says "the sky is drawn" (coverOff). So the chat can never be seen, not even for one frame, from the
 *     frame Android may still hold from before. The page locks itself first (window.__gxAway), synchronously.
 *  3. A safety timer removes the cover anyway, so a broken page can never leave the screen covered for good.
 */
public class MainActivity extends BridgeActivity {
    private static final long COLD_MAX_MS = 7000, RESUME_MAX_MS = 2500;

    private static volatile MainActivity live;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable giveUp = this::dropCover;
    private View cover;

    @Override public void onCreate(Bundle savedInstanceState) {
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        registerPlugin(GalaxyRingPlugin.class);       // must happen before super.onCreate()
        super.onCreate(savedInstanceState);
        live = this;
        cover = new View(this);
        applyCoverTheme();
        cover.setClickable(true);                      // swallow touches while covered
        addContentView(cover, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        raiseCover(COLD_MAX_MS);                       // cold start: covered until the page has drawn the sky
    }

    @Override public void onStart() { super.onStart(); Notif.appVisible = true; }

    @Override public void onStop() { Notif.appVisible = false; super.onStop(); }

    /** Leaving: cover first, then tell the page to lock (it does so synchronously). */
    @Override public void onPause() {
        raiseCover(0);
        runJs("window.__gxAway&&window.__gxAway()");
        super.onPause();
    }

    /** Coming back: still covered; the page locks (if it was not already) and removes the cover when the sky is on screen. */
    @Override public void onResume() {
        super.onResume();
        raiseCover(RESUME_MAX_MS);
        runJs("window.__gxBack&&window.__gxBack()");
    }

    @Override public void onDestroy() { if (live == this) live = null; h.removeCallbacksAndMessages(null); super.onDestroy(); }

    // ---------- cover ----------
    private void raiseCover(long maxMs) {
        h.removeCallbacks(giveUp);
        if (cover != null) { applyCoverTheme(); cover.setVisibility(View.VISIBLE); cover.bringToFront(); }
        if (maxMs > 0) h.postDelayed(giveUp, maxMs);
    }

    private void dropCover() {
        h.removeCallbacks(giveUp);
        if (cover != null) cover.setVisibility(View.GONE);
    }

    private void applyCoverTheme() {
        if (cover == null) return;
        SharedPreferences p = getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE);
        boolean light = "light".equals(p.getString(Cfg.PREF_THEME, "light"));
        int[] c = light ? new int[]{0xFFD3E3F1, 0xFFF0DAE4, 0xFFF7D6C6, 0xFFFBE5CE} : new int[]{0xFF07070A, 0xFF07070A};
        cover.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, c));
    }

    private void runJs(String js) {
        try {
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) wv.evaluateJavascript(js, null);
        } catch (Exception ignored) { /* the page may not be loaded yet */ }
    }

    /** Called by the page (GalaxyRing.coverOff) once the sky is drawn. Safe to call from any thread. */
    static void coverOff(String theme) {
        final MainActivity a = live;
        if (a == null) return;
        if (theme != null && (theme.equals("light") || theme.equals("dark")))
            a.getSharedPreferences(Cfg.PREFS, Context.MODE_PRIVATE).edit().putString(Cfg.PREF_THEME, theme).apply();
        a.runOnUiThread(a::dropCover);
    }
}
