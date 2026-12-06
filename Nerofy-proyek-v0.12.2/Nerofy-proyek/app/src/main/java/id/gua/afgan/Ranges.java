package id.gua.afgan;

/** Parser header HTTP Range (tanpa dependensi Android supaya bisa diuji di JVM biasa). */
final class Ranges {
    private Ranges() {}

    /**
     * @return {start, endInclusive}, atau null jika header tidak valid / tidak dapat dipenuhi.
     *         Header kosong atau bukan "bytes=" dianggap seluruh file: {0, len-1}.
     */
    static long[] parse(String header, long len) {
        if (len <= 0) return null;
        if (header == null || !header.startsWith("bytes=")) return new long[]{0, len - 1};
        String spec = header.substring(6).trim();
        if (spec.indexOf(',') >= 0) spec = spec.substring(0, spec.indexOf(',')).trim(); // hanya rentang pertama
        int dash = spec.indexOf('-');
        if (dash < 0) return null;
        String a = spec.substring(0, dash).trim(), b = spec.substring(dash + 1).trim();
        try {
            long start, end;
            if (a.isEmpty()) {                       // "-N" = N byte terakhir
                if (b.isEmpty()) return null;
                long n = Long.parseLong(b);
                if (n <= 0) return null;
                start = Math.max(0, len - n);
                end = len - 1;
            } else {
                start = Long.parseLong(a);
                end = b.isEmpty() ? len - 1 : Math.min(Long.parseLong(b), len - 1);
            }
            if (start < 0 || start >= len || end < start) return null;
            return new long[]{start, end};
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
