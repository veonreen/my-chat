package com.galaxyrelax.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.view.View;

import java.util.Random;

/**
 * The animated night sky of the "Meteor shower" screen: a deep gradient, twinkling stars and meteors streaking down.
 * Drawn by hand (no images, no libraries). Time-based, so it looks the same on every phone.
 */
final class MeteorView extends View {
    private static final class Meteor {
        float x, y, vx, vy, len, w, age, life, angle;
        LinearGradient shader;
    }

    private final Random rnd = new Random();
    private final Paint bg = new Paint(), star = new Paint(Paint.ANTI_ALIAS_FLAG), streak = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Meteor[] ms = new Meteor[9];
    private final float[] sx = new float[90], sy = new float[90], sr = new float[90], sp = new float[90];
    private long last = 0;
    private float nextSpawn = 0.2f, clock = 0f, dens = 1f;
    private LinearGradient sky, horizon;
    private final Paint horizonP = new Paint();

    MeteorView(Context c) {
        super(c);
        dens = c.getResources().getDisplayMetrics().density;
        for (int i = 0; i < sx.length; i++) { sx[i] = rnd.nextFloat(); sy[i] = rnd.nextFloat() * 0.85f; sr[i] = 0.6f + rnd.nextFloat() * 1.5f; sp[i] = rnd.nextFloat() * 6.28f; }
        glow.setColor(0xFFFFFFFF);
        streak.setStyle(Paint.Style.FILL);
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        sky = new LinearGradient(0, 0, 0, h, new int[]{0xFF070B22, 0xFF121A44, 0xFF2A1F4E, 0xFF4A2B55}, new float[]{0f, 0.45f, 0.8f, 1f}, Shader.TileMode.CLAMP);
        bg.setShader(sky);
        horizon = new LinearGradient(0, h * 0.72f, 0, h, 0x00E8A0A8, 0x66E8A0A8, Shader.TileMode.CLAMP);
        horizonP.setShader(horizon);
    }

    private void spawn(int w, int h) {
        for (int i = 0; i < ms.length; i++) {
            if (ms[i] != null) continue;
            Meteor m = new Meteor();
            float speed = (0.9f + rnd.nextFloat() * 0.9f) * w;                    // px per second
            double a = Math.toRadians(112 + rnd.nextFloat() * 22);               // down and to the left
            m.vx = (float) Math.cos(a) * speed; m.vy = (float) Math.sin(a) * speed;
            m.x = w * (0.35f + rnd.nextFloat() * 0.9f); m.y = -h * 0.05f + rnd.nextFloat() * h * 0.35f;
            m.len = (110 + rnd.nextFloat() * 190) * dens; m.w = (1.4f + rnd.nextFloat() * 1.8f) * dens;
            m.life = 0.9f + rnd.nextFloat() * 0.9f; m.angle = (float) Math.toDegrees(Math.atan2(m.vy, m.vx));
            m.shader = new LinearGradient(-m.len, 0, 0, 0, 0x00FFFFFF, 0xFFFFFFFF, Shader.TileMode.CLAMP);
            ms[i] = m;
            return;
        }
    }

    @Override protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        long now = System.nanoTime();
        float dt = last == 0 ? 0.016f : Math.min(0.05f, (now - last) / 1e9f);
        last = now; clock += dt;

        c.drawRect(0, 0, w, h, bg);
        // twinkling stars
        for (int i = 0; i < sx.length; i++) {
            float a = 0.35f + 0.65f * (0.5f + 0.5f * (float) Math.sin(clock * (1.1f + (i % 5) * 0.35f) + sp[i]));
            star.setColor(0xFFFFFFFF); star.setAlpha((int) (255 * a));
            c.drawCircle(sx[i] * w, sy[i] * h, sr[i] * dens, star);
        }
        c.drawRect(0, h * 0.72f, w, h, horizonP);

        // meteors
        nextSpawn -= dt;
        if (nextSpawn <= 0) { spawn(w, h); nextSpawn = 0.18f + rnd.nextFloat() * 0.55f; }
        for (int i = 0; i < ms.length; i++) {
            Meteor m = ms[i];
            if (m == null) continue;
            m.age += dt; m.x += m.vx * dt; m.y += m.vy * dt;
            if (m.age > m.life || m.y > h + m.len || m.x < -m.len) { ms[i] = null; continue; }
            float f = m.age / m.life, alpha = (float) Math.sin(Math.PI * Math.min(1f, f * 1.15f));
            c.save();
            c.translate(m.x, m.y); c.rotate(m.angle);
            streak.setShader(m.shader); streak.setAlpha((int) (235 * alpha));
            c.drawRect(-m.len, -m.w / 2, 0, m.w / 2, streak);
            glow.setAlpha((int) (255 * alpha));
            c.drawCircle(0, 0, m.w * 1.25f, glow);
            glow.setAlpha((int) (70 * alpha));
            c.drawCircle(0, 0, m.w * 3.4f, glow);
            c.restore();
        }
        postInvalidateOnAnimation();
    }

    @Override protected void onDetachedFromWindow() { last = 0; super.onDetachedFromWindow(); }
}
