package com.galaxyrelax.app;

import android.app.Application;

/** A new app process means no alert can be sounding: if an earlier one died while holding the alarm volume, give it back now. */
public class GalaxyApp extends Application {
    @Override public void onCreate() {
        super.onCreate();
        AlarmVolume.restore(this);
    }
}
