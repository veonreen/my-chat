package com.galaxyrelax.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GalaxyRingPlugin.class);       // must happen before super.onCreate()
        super.onCreate(savedInstanceState);
    }

    @Override public void onStart() { super.onStart(); Notif.appVisible = true; }

    @Override public void onStop() { Notif.appVisible = false; super.onStop(); }
}
