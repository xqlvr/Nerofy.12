package id.gua.afgan;

/** Perhitungan equalizer murni (tanpa Android) supaya bisa diuji di JVM. */
final class EqMath {
    private EqMath() {}

    /** Titik pusat 5 slider di UI (Hz). */
    static final int[] UI_HZ = {60, 230, 910, 3600, 14000};

    /** Gain (dB) pada frekuensi hz: interpolasi linear pada skala log di antara 5 titik slider. */
    static float gainAt(float hz, float[] g) {
        if (hz <= UI_HZ[0]) return g[0];
        if (hz >= UI_HZ[4]) return g[4];
        for (int i = 0; i < 4; i++) {
            if (hz <= UI_HZ[i + 1]) {
                double f = (Math.log(hz) - Math.log(UI_HZ[i])) / (Math.log(UI_HZ[i + 1]) - Math.log(UI_HZ[i]));
                return (float) (g[i] + (g[i + 1] - g[i]) * f);
            }
        }
        return g[4];
    }

    /** true jika semua gain ~0 dB: equalizer dimatikan agar jalur audio tidak diubah sama sekali. */
    static boolean isFlat(float[] g) {
        for (float v : g) if (Math.abs(v) >= 0.05f) return false;
        return true;
    }

    /**
     * Level band dalam milibel. Semua band diturunkan sebesar boost terbesar (preamp negatif),
     * sehingga EQ tidak pernah menaikkan di atas 0 dB dan tidak menimbulkan clipping.
     */
    static int levelMb(float hz, float[] g, int minMb, int maxMb) {
        float boost = 0;
        for (float v : g) boost = Math.max(boost, v);
        int mb = Math.round((gainAt(hz, g) - boost) * 100f);
        return Math.max(minMb, Math.min(maxMb, mb));
    }
}
