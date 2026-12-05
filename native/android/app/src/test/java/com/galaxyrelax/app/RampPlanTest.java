package com.galaxyrelax.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** The loudness plan of the challenge alert:  gradlew :app:testReleaseUnitTest */
public class RampPlanTest {
    private static final int[] MAXES = {5, 7, 15, 16, 25, 30};     // alarm stream steps differ from phone to phone

    @Test public void startsAtThePhonesVolumeButNeverBelow30Percent() {
        for (int max : MAXES) for (int cur = 0; cur <= max; cur++) {
            int s = RampPlan.startLevel(cur, max);
            assertTrue("at least 30 % (" + cur + "/" + max + ")", s * 100 >= max * 30);
            assertTrue("never quieter than the phone is set", s >= cur);
            assertTrue(s <= max);
            if (cur * 100 >= max * 30) assertEquals("a louder phone is left where it is", cur, s);
        }
        assertEquals(3, RampPlan.startLevel(0, 7));       // 30 % of 7 = 2.1 -> 3
        assertEquals(5, RampPlan.startLevel(1, 16));      // 4.8 -> 5
        assertEquals(3, RampPlan.startLevel(0, 10));      // exactly 30 %
        assertEquals(0, RampPlan.startLevel(0, 0));
    }

    @Test public void climbsInTwoSecondStepsToFullAt20Seconds() {
        for (int max : MAXES) for (int start = RampPlan.startLevel(0, max); start <= max; start++) {
            assertEquals(start, RampPlan.streamLevel(start, max, 0));
            assertEquals(start, RampPlan.streamLevel(start, max, 1999));
            int last = start;
            for (long t = 0; t <= 45_000; t += 100) {
                int v = RampPlan.streamLevel(start, max, t);
                assertTrue("only up", v >= last);
                if (v != last) assertEquals("changes only on a 2 s step", 0, t % 2000);
                if (t < 18_000 && max - start >= 5) assertTrue("not full before the end", v < max);
                last = v;
            }
            assertEquals(max, RampPlan.streamLevel(start, max, 20_000));
            assertEquals(max, RampPlan.streamLevel(start, max, 44_000));
        }
    }

    @Test public void playerGainGoesFrom30To100Percent() {
        assertEquals(0.3f, RampPlan.gain(0), 0.0001f);
        assertEquals(0.65f, RampPlan.gain(10_000), 0.0001f);
        assertEquals(1.0f, RampPlan.gain(20_000), 0.0001f);
        assertEquals(1.0f, RampPlan.gain(44_000), 0.0001f);
        assertEquals(0.3f, RampPlan.gain(-5), 0.0001f);
    }
}
