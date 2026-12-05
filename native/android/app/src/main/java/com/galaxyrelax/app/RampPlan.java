package com.galaxyrelax.app;

/**
 * How loud the challenge alert is at every moment. Plain arithmetic with no Android in it, so it is unit tested on the PC.
 *  - Alarm volume: starts where the phone already is (never below 30 %), goes up one step every 2 s, full at 20 s.
 *  - Player gain: 0.3 -> 1.0 over the same 20 s.
 */
final class RampPlan {
    private RampPlan() {}

    static final int MIN_PERCENT = 30;
    static final long STEP_MS = 2000L, FULL_MS = 20_000L;
    static final float GAIN_FROM = 0.3f, GAIN_TO = 1.0f;

    /** Alarm stream level to begin with. */
    static int startLevel(int current, int max) {
        if (max <= 0) return 0;
        int floor = (max * MIN_PERCENT + 99) / 100;          // 30 % rounded up, in whole steps
        return Math.min(max, Math.max(current, floor));
    }

    /** Alarm stream level after elapsedMs (changes only on whole 2 s steps, ends exactly on max). */
    static int streamLevel(int start, int max, long elapsedMs) {
        long steps = FULL_MS / STEP_MS;
        long k = Math.max(0L, Math.min(steps, elapsedMs / STEP_MS));
        return start + (int) Math.round((max - start) * (double) k / steps);
    }

    /** MediaPlayer gain after elapsedMs. */
    static float gain(long elapsedMs) {
        float t = Math.max(0f, Math.min(1f, elapsedMs / (float) FULL_MS));
        return GAIN_FROM + (GAIN_TO - GAIN_FROM) * t;
    }
}
