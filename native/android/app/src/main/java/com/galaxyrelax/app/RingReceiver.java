package com.galaxyrelax.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The "Later" button of the alert notification, and the alarm-volume watchdog. */
public class RingReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (Cfg.ACT_RESTORE.equals(intent.getAction())) { if (!RingService.isRinging()) AlarmVolume.restore(context); return; }
        if (!Cfg.ACT_DECLINE.equals(intent.getAction())) return;
        String id = intent.getStringExtra(Cfg.EXTRA_ID), ack = intent.getStringExtra(Cfg.EXTRA_ACK);
        RingService.reply(context, id, ack, "declined");
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(Cfg.NOTIF_RING);
    }
}
