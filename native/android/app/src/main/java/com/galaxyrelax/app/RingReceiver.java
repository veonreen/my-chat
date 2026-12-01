package com.galaxyrelax.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The "Decline" button of the ring notification. */
public class RingReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null || !Cfg.ACT_DECLINE.equals(intent.getAction())) return;
        String id = intent.getStringExtra(Cfg.EXTRA_ID), ack = intent.getStringExtra(Cfg.EXTRA_ACK);
        RingService.reply(context, id, ack, "declined");
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(Cfg.NOTIF_RING);
    }
}
