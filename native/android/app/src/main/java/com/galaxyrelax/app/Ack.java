package com.galaxyrelax.app;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Tells the server what this phone did with a ring: seen / answered / declined. Uses the one-time token from the FCM message (no login needed). */
final class Ack {
    private Ack() {}

    static void send(final String ack, final String state) {
        if (ack == null || ack.length() != 32) return;
        new Thread(() -> {
            for (int attempt = 0; attempt < 3; attempt++) {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(Cfg.API).openConnection();
                    c.setConnectTimeout(6000);
                    c.setReadTimeout(6000);
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "text/plain");
                    byte[] body = ("{\"action\":\"ringack\",\"ack\":\"" + ack + "\",\"state\":\"" + state + "\"}").getBytes(StandardCharsets.UTF_8);
                    try (OutputStream os = c.getOutputStream()) { os.write(body); }
                    int code = c.getResponseCode();
                    if (code >= 200 && code < 300) return;
                } catch (Exception ignored) {
                    // retry
                } finally {
                    if (c != null) c.disconnect();
                }
                try { Thread.sleep(700L * (attempt + 1)); } catch (InterruptedException e) { return; }
            }
        }, "ring-ack").start();
    }
}
