package id.gua.afgan;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Indeks lagu dari MediaStore, disimpan di memori sebagai array tak-berubah.
 * Dipindai di thread latar; dibaca dari thread mana pun (volatile + snapshot).
 * File audio tidak pernah dibaca/dimuat ke memori di sini, hanya metadata.
 */
final class MusicLibrary {
    static final String UNKNOWN_ARTIST = "Artis tidak diketahui";

    static final class Track {
        final long id, albumId, duration, modified;
        final String title, artist, album, mime, hay, sort;

        Track(long id, String title, String artist, String album, long albumId, long duration, long modified, String mime) {
            this.id = id; this.title = title; this.artist = artist; this.album = album;
            this.albumId = albumId; this.duration = duration; this.modified = modified; this.mime = mime;
            this.hay = (title + " " + artist + " " + album).toLowerCase(Locale.ROOT);
            this.sort = title.toLowerCase(Locale.ROOT);
        }

        JSONObject json() {
            JSONObject o = new JSONObject();
            try {
                o.put("id", id).put("title", title).put("artist", artist).put("album", album)
                 .put("dur", duration).put("mod", modified);
            } catch (JSONException ignored) { /* kunci tetap, tidak mungkin gagal */ }
            return o;
        }
    }

    private volatile Track[] tracks = new Track[0];
    private volatile Map<Long, Track> byId = Collections.emptyMap();
    private volatile String version = "";

    // cache hasil filter terakhir (pencarian sambil mengetik memanggil berulang kali)
    private final Object cacheLock = new Object();
    private String lastKey;
    private Track[] lastTracks;
    private int[] lastIdx;

    static Uri baseUri() {
        return Build.VERSION.SDK_INT >= 29
                ? MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
                : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
    }

    static Uri uriOf(long id) { return ContentUris.withAppendedId(baseUri(), id); }

    int size() { return tracks.length; }
    String version() { return version; }
    Track get(long id) { return byId.get(id); }

    /** Pindai MediaStore. @return true jika isi berubah dibanding pindaian sebelumnya. Melempar SecurityException tanpa izin. */
    boolean scan(ContentResolver cr) {
        String[] proj = {
                MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.ALBUM_ID, MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.DATE_MODIFIED, MediaStore.Audio.Media.MIME_TYPE, MediaStore.Audio.Media.DISPLAY_NAME
        };
        ArrayList<Track> out = new ArrayList<>();
        try (Cursor c = cr.query(baseUri(), proj, MediaStore.Audio.Media.IS_MUSIC + " != 0", null, null)) {
            if (c == null) return false;
            while (c.moveToNext()) {
                long id = c.getLong(0);
                String title = clean(c.getString(1));
                if (title == null) {
                    String dn = c.getString(8);
                    title = dn == null ? "Tanpa judul" : dn.replaceFirst("\\.[^.]+$", "");
                }
                String artist = clean(c.getString(2));
                if (artist == null || "<unknown>".equals(artist)) artist = UNKNOWN_ARTIST;
                String album = clean(c.getString(3));
                if (album == null) album = "";
                String mime = c.getString(7);
                out.add(new Track(id, title, artist, album, c.getLong(4), c.getLong(5), c.getLong(6),
                        mime == null ? "audio/mpeg" : mime));
            }
        }
        Collections.sort(out, (a, b) -> {
            int r = a.sort.compareTo(b.sort);
            return r != 0 ? r : a.artist.compareToIgnoreCase(b.artist);
        });
        Track[] arr = out.toArray(new Track[0]);
        long h = arr.length;
        HashMap<Long, Track> map = new HashMap<>(arr.length * 2);
        for (Track t : arr) { h = h * 31 + (t.id ^ (t.modified << 1)); map.put(t.id, t); }
        String v = arr.length + ":" + h;
        boolean changed = !v.equals(version);
        byId = map;
        tracks = arr;
        version = v;
        synchronized (cacheLock) { lastKey = null; lastTracks = null; lastIdx = null; }
        return changed;
    }

    private static String clean(String s) {
        if (s == null) return null;
        s = s.trim();
        return s.isEmpty() ? null : s;
    }

    /** Indeks lagu yang cocok dengan kueri; null berarti semua lagu. Semua kata harus ditemukan. */
    private int[] filter(String q) {
        String key = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        if (key.isEmpty()) return null;
        Track[] t = tracks;
        synchronized (cacheLock) {
            if (key.equals(lastKey) && lastTracks == t) return lastIdx;
        }
        String[] words = key.split("\\s+");
        int[] tmp = new int[t.length];
        int n = 0;
        for (int i = 0; i < t.length; i++) {
            boolean ok = true;
            for (String w : words) if (!t[i].hay.contains(w)) { ok = false; break; }
            if (ok) tmp[n++] = i;
        }
        int[] res = java.util.Arrays.copyOf(tmp, n);
        synchronized (cacheLock) { lastKey = key; lastTracks = t; lastIdx = res; }
        return res;
    }

    int count(String q) {
        int[] f = filter(q);
        return f == null ? tracks.length : f.length;
    }

    /** Satu halaman hasil sebagai JSON: {"total":N,"items":[...]} */
    String page(int offset, int limit, String q) {
        Track[] t = tracks;
        int[] f = filter(q);
        int total = f == null ? t.length : f.length;
        JSONArray items = new JSONArray();
        int end = Math.min(total, offset + limit);
        for (int i = Math.max(0, offset); i < end; i++) items.put(t[f == null ? i : f[i]].json());
        JSONObject o = new JSONObject();
        try { o.put("total", total).put("items", items); } catch (JSONException ignored) { }
        return o.toString();
    }

    /** Daftar id sesuai urutan tampil, sebagai array JSON angka. */
    String ids(String q) {
        Track[] t = tracks;
        int[] f = filter(q);
        int n = f == null ? t.length : f.length;
        StringBuilder sb = new StringBuilder(n * 8 + 2).append('[');
        for (int i = 0; i < n; i++) {
            if (i > 0) sb.append(',');
            sb.append(t[f == null ? i : f[i]].id);
        }
        return sb.append(']').toString();
    }
}
