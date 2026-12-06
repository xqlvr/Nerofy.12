package id.gua.afgan;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.audiofx.Equalizer;

/** Equalizer sistem (AudioEffect) yang menempel pada audio session ExoPlayer. Dipakai hanya dari main thread. */
final class EqEngine {
    private static final String PREFS = "eq", KEY = "g";
    private final SharedPreferences prefs;
    private Equalizer eq;
    private float[] gains;

    EqEngine(Context c) {
        prefs = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        gains = load(c);
    }

    static float[] load(Context c) {
        float[] g = new float[5];
        String s = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "");
        String[] p = s.split(",");
        if (p.length == 5) {
            try { for (int i = 0; i < 5; i++) g[i] = Math.max(-12f, Math.min(12f, Float.parseFloat(p[i]))); }
            catch (NumberFormatException e) { g = new float[5]; }
        }
        return g;
    }

    static void save(Context c, float[] g) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 5; i++) sb.append(i > 0 ? "," : "").append(g[i]);
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, sb.toString()).apply();
    }

    boolean supported() { return eq != null; }

    void attach(int session) {
        release();
        if (session <= 0) return;
        try {
            eq = new Equalizer(0, session);
        } catch (RuntimeException e) { // perangkat tidak mendukung / efek tidak tersedia
            eq = null;
            return;
        }
        apply();
    }

    void set(float[] g) {
        gains = g;
        apply();
    }

    private void apply() {
        if (eq == null) return;
        try {
            if (EqMath.isFlat(gains)) { eq.setEnabled(false); return; }
            short[] range = eq.getBandLevelRange();
            short n = eq.getNumberOfBands();
            for (short b = 0; b < n; b++) {
                float hz = eq.getCenterFreq(b) / 1000f; // milliHertz -> Hz
                eq.setBandLevel(b, (short) EqMath.levelMb(hz, gains, range[0], range[1]));
            }
            eq.setEnabled(true);
        } catch (RuntimeException ignored) { /* efek hilang saat session berganti; attach berikutnya menerapkan ulang */ }
    }

    void release() {
        if (eq != null) {
            try { eq.release(); } catch (RuntimeException ignored) { }
            eq = null;
        }
    }
}
