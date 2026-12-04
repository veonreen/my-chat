package com.galaxyrelax.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Encrypted storage for the one thing the page wants to keep between launches: the sign-in of this phone.
 * AES-256-GCM with a key made inside the Android Keystore (it cannot be read out of the phone); only the sealed bytes are written to
 * the app's private preferences, and the app is excluded from backups (allowBackup=false).
 */
final class SecureStore {
    private SecureStore() {}

    private static final String ALIAS = "bs_session_v1";
    private static final String PREFS = "bssecure";
    private static final String ITEM = "session";
    private static final int IV_LEN = 12, TAG_BITS = 128;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return g.generateKey();
    }

    static synchronized void put(Context c, String value) throws Exception {
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.ENCRYPT_MODE, key());
        byte[] iv = ci.getIV(), ct = ci.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] out = new byte[iv.length + ct.length];
        System.arraycopy(iv, 0, out, 0, iv.length);
        System.arraycopy(ct, 0, out, iv.length, ct.length);
        if (!prefs(c).edit().putString(ITEM, Base64.encodeToString(out, Base64.NO_WRAP)).commit()) throw new IllegalStateException("not_written");
    }

    /** "" when nothing is stored, or when it cannot be opened any more (then the person simply signs in again). */
    static synchronized String get(Context c) {
        String s = prefs(c).getString(ITEM, "");
        if (s == null || s.isEmpty()) return "";
        try {
            byte[] all = Base64.decode(s, Base64.NO_WRAP);
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(TAG_BITS, all, 0, IV_LEN));
            return new String(ci.doFinal(all, IV_LEN, all.length - IV_LEN), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    static synchronized void clear(Context c) { prefs(c).edit().clear().commit(); }
}
