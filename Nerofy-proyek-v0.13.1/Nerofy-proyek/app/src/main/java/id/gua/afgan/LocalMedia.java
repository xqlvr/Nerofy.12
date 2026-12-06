package id.gua.afgan;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.util.Size;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Semaphore;

/**
 * Melayani file lagu (dengan Range, tanpa memuat ke memori) dan thumbnail cover
 * ke WebView lewat shouldInterceptRequest. Dipanggil dari thread I/O WebView.
 */
final class LocalMedia {
    private LocalMedia() {}

    /** Maksimal 2 dekode cover bersamaan agar RAM/CPU tetap rendah. */
    private static final Semaphore ART_SLOTS = new Semaphore(2);
    private static final long ART_CACHE_MAX = 160L << 20, ART_CACHE_KEEP = 120L << 20;
    private static final long MAX_PIXELS = 64_000_000L;

    static WebResourceResponse notFound(int code, String reason) {
        return new WebResourceResponse("text/plain", "utf-8", code, reason, null, new ByteArrayInputStream(new byte[0]));
    }

    /* ---------------- audio dengan dukungan Range ---------------- */

    static WebResourceResponse media(Context ctx, long id, String mime, String rangeHeader) {
        ParcelFileDescriptor pfd = null;
        try {
            pfd = ctx.getContentResolver().openFileDescriptor(MusicLibrary.uriOf(id), "r");
            if (pfd == null) return notFound(404, "Not Found");
            long len = pfd.getStatSize();
            long[] r = Ranges.parse(rangeHeader, len);
            Map<String, String> h = new HashMap<>();
            h.put("Accept-Ranges", "bytes");
            if (r == null) {
                h.put("Content-Range", "bytes */" + len);
                pfd.close();
                return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0]));
            }
            boolean partial = rangeHeader != null && rangeHeader.startsWith("bytes=");
            long count = r[1] - r[0] + 1;
            h.put("Content-Length", String.valueOf(count));
            if (partial) h.put("Content-Range", "bytes " + r[0] + "-" + r[1] + "/" + len);
            FileInputStream in = new ParcelFileDescriptor.AutoCloseInputStream(pfd);
            pfd = null; // kepemilikan pindah ke stream
            if (r[0] > 0) {
                try { in.getChannel().position(r[0]); } catch (IOException e) { in.close(); throw e; }
            }
            return new WebResourceResponse(mime, null, partial ? 206 : 200, partial ? "Partial Content" : "OK", h, new Bounded(in, count));
        } catch (Exception e) {
            return notFound(404, "Not Found");
        } finally {
            if (pfd != null) try { pfd.close(); } catch (IOException ignored) { }
        }
    }

    private static final class Bounded extends FilterInputStream {
        private long left;
        Bounded(InputStream in, long limit) { super(in); left = limit; }
        @Override public int read() throws IOException {
            if (left <= 0) return -1;
            int b = super.read();
            if (b >= 0) left--;
            return b;
        }
        @Override public int read(byte[] buf, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int n = super.read(buf, off, (int) Math.min(len, left));
            if (n > 0) left -= n;
            return n;
        }
        @Override public long skip(long n) throws IOException {
            long s = super.skip(Math.min(n, left));
            if (s > 0) left -= s;
            return s;
        }
        @Override public int available() throws IOException { return (int) Math.min(super.available(), left); }
    }

    /* ---------------- cover: thumbnail + cache disk ---------------- */

    static WebResourceResponse art(Context ctx, long id, int size, long mod) {
        File dir = new File(ctx.getCacheDir(), "art");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        String key = id + "_" + size + "_" + mod;
        File jpg = new File(dir, key + ".jpg"), none = new File(dir, key + ".none");
        try {
            if (!jpg.exists() && !none.exists()) {
                ART_SLOTS.acquire();
                try {
                    if (!jpg.exists() && !none.exists()) {
                        if (!render(ctx, id, size, jpg)) {
                            //noinspection ResultOfMethodCallIgnored
                            none.createNewFile(); // ingat bahwa cover tidak ada, jangan coba lagi
                        }
                    }
                } finally {
                    ART_SLOTS.release();
                }
            }
            if (jpg.exists()) {
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "max-age=31536000");
                return new WebResourceResponse("image/jpeg", null, 200, "OK", h, new FileInputStream(jpg));
            }
        } catch (Exception ignored) { }
        return notFound(404, "Not Found");
    }

    /** Embedded art dulu; lalu thumbnail sistem (termasuk folder.jpg) di Android 10+. */
    private static boolean render(Context ctx, long id, int size, File target) {
        Uri uri = MusicLibrary.uriOf(id);
        Bitmap bmp = null;
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(ctx, uri);
            byte[] data = mmr.getEmbeddedPicture();
            if (data != null) bmp = decode(data, size);
        } catch (Throwable ignored) {
        } finally {
            try { mmr.release(); } catch (Exception ignored) { }
        }
        if (bmp == null && Build.VERSION.SDK_INT >= 29) {
            try { bmp = ctx.getContentResolver().loadThumbnail(uri, new Size(size, size), null); } catch (Throwable ignored) { }
        }
        if (bmp == null) return false;
        File tmp = new File(target.getParentFile(), target.getName() + "." + Thread.currentThread().getId() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            if (!bmp.compress(Bitmap.CompressFormat.JPEG, 88, out)) return false;
            out.flush();
        } catch (IOException e) {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
            return false;
        } finally {
            bmp.recycle();
        }
        if (!tmp.renameTo(target)) { //noinspection ResultOfMethodCallIgnored
            tmp.delete(); return target.exists(); }
        return true;
    }

    /** Periksa ukuran sebelum decoding; turunkan resolusi saat membaca. */
    private static Bitmap decode(byte[] data, int size) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(data, 0, data.length, o);
        int w = o.outWidth, h = o.outHeight;
        if (w <= 0 || h <= 0 || (long) w * h > MAX_PIXELS) return null;
        int s = 1;
        while (w / (s * 2) >= size && h / (s * 2) >= size) s *= 2;
        o = new BitmapFactory.Options();
        o.inSampleSize = s;
        Bitmap b = BitmapFactory.decodeByteArray(data, 0, data.length, o);
        if (b == null) return null;
        int max = Math.max(b.getWidth(), b.getHeight());
        if (max > size) {
            float f = (float) size / max;
            Bitmap sc = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * f)), Math.max(1, Math.round(b.getHeight() * f)), true);
            if (sc != b) b.recycle();
            b = sc;
        }
        return b;
    }

    /** Jaga cache cover di bawah batas ukuran: hapus yang paling lama diubah. */
    static void trimArtCache(Context ctx) {
        File[] files = new File(ctx.getCacheDir(), "art").listFiles();
        if (files == null) return;
        long total = 0;
        for (File f : files) total += f.length();
        if (total <= ART_CACHE_MAX) return;
        Arrays.sort(files, new Comparator<File>() {
            @Override public int compare(File a, File b) { return Long.compare(a.lastModified(), b.lastModified()); }
        });
        for (File f : files) {
            if (total <= ART_CACHE_KEEP) break;
            long l = f.length();
            if (f.delete()) total -= l;
        }
    }
}
