package id.gua.afgan;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.Nullable;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;
import java.util.ArrayList;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Jembatan Activity -> ExoPlayer di PlaybackService (satu proses, tanpa IPC, sehingga antrean ribuan lagu murah).
 * Semua method harus dipanggil dari main thread. Status dikirim ke JS sebagai event lewat Sink.
 */
final class NativePlayer {
    interface Sink { void emit(org.json.JSONObject o); }

    private static final int MAX_ERROR_STREAK = 5;

    private final Context ctx;
    private final MusicLibrary lib;
    private final Sink sink;
    private final Handler h = new Handler(Looper.getMainLooper());
    private ExoPlayer player;
    private boolean visible;
    private IslandOverlay island;
    private int errStreak;

    private final Player.Listener listener = new Player.Listener() {
        @Override public void onMediaItemTransition(@Nullable MediaItem item, int reason) {
            if (item != null) sink.emit(MainActivity.ev("tr", "id", parse(item.mediaId), "sid", item.mediaId));
            pushIsland();
        }
        @Override public void onIsPlayingChanged(boolean playing) {
            if (playing) errStreak = 0;
            pushIsland();
            state();
            tick();
        }
        @Override public void onPlaybackStateChanged(int s) { state(); }
        @Override public void onPlayerError(PlaybackException e) { handleError(); }
    };

    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            ExoPlayer p = player;
            if (p == null || !visible || !p.isPlaying()) return;
            pos(p);
            h.postDelayed(this, 500);
        }
    };

    NativePlayer(Context appCtx, MusicLibrary lib, Sink sink) {
        this.ctx = appCtx; this.lib = lib; this.sink = sink;
    }

    private static long parse(String s) { try { return Long.parseLong(s); } catch (RuntimeException e) { return -1; } }

    /* ---------- koneksi ke service ---------- */

    private void attach(ExoPlayer p) {
        if (player == p) return;
        if (player != null) { try { player.removeListener(listener); } catch (RuntimeException ignored) { } }
        player = p;
        p.addListener(listener);
        sink.emit(MainActivity.ev("eq", "ok", PlaybackService.eqSupported()));
    }

    /** Jalankan r saat player siap (menyalakan service jika perlu). */
    private void ensure(Runnable r) {
        ExoPlayer cur = PlaybackService.playerOrNull();
        if (cur != null) { attach(cur); r.run(); return; }
        PlaybackService.start(ctx, p -> { attach(p); r.run(); });
    }

    void setIsland(IslandOverlay i) { island = i; }

    private void pushIsland() {
        IslandOverlay i = island;
        ExoPlayer p = player;
        if (i == null || p == null) return;
        MediaItem m = p.getCurrentMediaItem();
        if (m == null) return;
        MediaMetadata md = m.mediaMetadata;
        String t = md.title == null ? "" : md.title.toString();
        String a = md.artist == null ? "" : md.artist.toString();
        String img = md.artworkUri == null ? "" : md.artworkUri.toString();
        i.update(t, a, img, p.isPlaying());
    }

    void setVisible(boolean v) {
        visible = v;
        if (v && player != null) { state(); pos(player); }
        tick();
    }

    void release() {
        h.removeCallbacksAndMessages(null);
        if (player != null) { try { player.removeListener(listener); } catch (RuntimeException ignored) { } player = null; }
    }

    /* ---------- perintah dari JS ---------- */

    void play(String idsJson, String startId, boolean shuffle, boolean repeatOne, double speed) {
        ensure(() -> {
            try {
                JSONArray a = new JSONArray(idsJson);
                ArrayList<MediaItem> items = new ArrayList<>(a.length());
                int start = 0;
                for (int i = 0; i < a.length(); i++) {
                    MusicLibrary.Track t = lib.get(a.getLong(i));
                    if (t == null) continue; // lagu sudah dihapus dari penyimpanan
                    if (String.valueOf(t.id).equals(startId)) start = items.size();
                    items.add(item(t));
                }
                if (items.isEmpty()) {
                    sink.emit(MainActivity.ev("nerr", "msg", "Lagu tidak ditemukan di perangkat.", "final", true));
                    return;
                }
                ExoPlayer p = player;
                errStreak = 0;
                p.setShuffleModeEnabled(shuffle);
                p.setRepeatMode(repeatOne ? Player.REPEAT_MODE_ONE : Player.REPEAT_MODE_ALL);
                p.setPlaybackSpeed((float) Math.max(0.5, Math.min(2.0, speed)));
                p.setMediaItems(items, start, C.TIME_UNSET);
                p.prepare();
                p.play();
            } catch (JSONException e) {
                sink.emit(MainActivity.ev("nerr", "msg", "Antrean tidak valid.", "final", true));
            }
        });
    }

    /** Putar daftar lagu online (stream https). json: [{id,url,title,artist,img}]. */
    void playUrls(String json, String startId, boolean shuffle, boolean repeatOne, double speed) {
        ensure(() -> {
            try {
                JSONArray a = new JSONArray(json);
                ArrayList<MediaItem> items = new ArrayList<>(a.length());
                int start = 0;
                for (int i = 0; i < a.length(); i++) {
                    JSONObject o = a.getJSONObject(i);
                    String url = o.optString("url", "");
                    if (!url.startsWith("https://")) continue;
                    String id = o.optString("id", "");
                    if (id.equals(startId)) start = items.size();
                    MediaMetadata.Builder md = new MediaMetadata.Builder()
                            .setTitle(o.optString("title", ""))
                            .setArtist(o.optString("artist", ""));
                    String img = o.optString("img", "");
                    if (img.startsWith("https://")) md.setArtworkUri(Uri.parse(img));
                    items.add(new MediaItem.Builder().setMediaId(id).setUri(url).setMediaMetadata(md.build()).build());
                }
                if (items.isEmpty()) {
                    sink.emit(MainActivity.ev("nerr", "msg", "Lagu tidak punya alamat stream yang valid.", "final", true));
                    return;
                }
                ExoPlayer p = player;
                errStreak = 0;
                p.setShuffleModeEnabled(shuffle);
                p.setRepeatMode(repeatOne ? Player.REPEAT_MODE_ONE : Player.REPEAT_MODE_ALL);
                p.setPlaybackSpeed((float) Math.max(0.5, Math.min(2.0, speed)));
                p.setMediaItems(items, start, C.TIME_UNSET);
                p.prepare();
                p.play();
            } catch (JSONException e) {
                sink.emit(MainActivity.ev("nerr", "msg", "Antrean tidak valid.", "final", true));
            }
        });
    }

    private static MediaItem item(MusicLibrary.Track t) {
        return new MediaItem.Builder()
                .setMediaId(String.valueOf(t.id))
                .setUri(MusicLibrary.uriOf(t.id))
                .setMediaMetadata(new MediaMetadata.Builder().setTitle(t.title).setArtist(t.artist).setAlbumTitle(t.album).build())
                .build();
    }

    void toggle() {
        ExoPlayer p = player;
        if (p == null || p.getMediaItemCount() == 0) return;
        if (p.isPlaying()) { p.pause(); return; }
        if (p.getPlaybackState() == Player.STATE_IDLE) p.prepare();
        else if (p.getPlaybackState() == Player.STATE_ENDED) p.seekToDefaultPosition();
        p.play();
    }

    void next() { skip(true); }
    void prev() { skip(false); }

    private void skip(boolean forward) {
        ExoPlayer p = player;
        if (p == null || p.getMediaItemCount() == 0) return;
        if (forward) p.seekToNextMediaItem(); else p.seekToPreviousMediaItem();
        if (p.getPlaybackState() == Player.STATE_IDLE) p.prepare();
        p.play();
    }

    void seek(double fraction) {
        ExoPlayer p = player;
        if (p == null) return;
        long d = p.getDuration();
        if (d != C.TIME_UNSET && d > 0) p.seekTo((long) (Math.max(0, Math.min(1, fraction)) * d));
    }

    void mode(boolean shuffle, boolean repeatOne) {
        ExoPlayer p = player;
        if (p == null) return;
        p.setShuffleModeEnabled(shuffle);
        p.setRepeatMode(repeatOne ? Player.REPEAT_MODE_ONE : Player.REPEAT_MODE_ALL);
    }

    void speed(double s) {
        ExoPlayer p = player;
        if (p != null) p.setPlaybackSpeed((float) Math.max(0.5, Math.min(2.0, s)));
    }

    /** JS mulai memutar sumber lain (web): jeda pemutar native. */
    void pause() {
        ExoPlayer p = PlaybackService.playerOrNull();
        if (p != null && p.isPlaying()) p.pause();
    }

    /** Aplikasi dibuka kembali saat musik masih berjalan: kirim antrean (id teks) dan status ke JS. */
    void sync() {
        ExoPlayer cur = PlaybackService.playerOrNull();
        if (cur == null || cur.getMediaItemCount() == 0) return;
        attach(cur);
        JSONArray sids = new JSONArray();
        for (int i = 0; i < cur.getMediaItemCount(); i++) sids.put(cur.getMediaItemAt(i).mediaId);
        MediaItem now = cur.getCurrentMediaItem();
        sink.emit(MainActivity.ev("sync", "sids", sids, "sid", now == null ? "" : now.mediaId,
                "playing", cur.isPlaying(), "shuffle", cur.getShuffleModeEnabled(),
                "repeat", cur.getRepeatMode() == Player.REPEAT_MODE_ONE, "speed", cur.getPlaybackParameters().speed));
        pos(cur);
    }

    /* ---------- event ke JS ---------- */

    private void state() {
        ExoPlayer p = player;
        if (p == null) return;
        sink.emit(MainActivity.ev("nstate", "playing", p.isPlaying(), "pw", p.getPlayWhenReady(), "st", p.getPlaybackState()));
    }

    private void pos(ExoPlayer p) {
        long d = p.getDuration();
        sink.emit(MainActivity.ev("npos", "p", p.getCurrentPosition(), "d", d == C.TIME_UNSET ? 0 : d));
    }

    private void tick() {
        h.removeCallbacks(ticker);
        if (visible && player != null && player.isPlaying()) h.post(ticker);
    }

    /** File rusak / format tidak didukung / lagu terhapus: lewati ke lagu berikutnya, jangan crash dan jangan berputar tanpa henti. */
    private void handleError() {
        ExoPlayer p = player;
        if (p == null) return;
        errStreak++;
        if (errStreak <= MAX_ERROR_STREAK && p.getMediaItemCount() > 1) {
            sink.emit(MainActivity.ev("nerr", "msg", "Lagu tidak bisa diputar, dilewati.", "final", false));
            p.seekToNextMediaItem();
            p.prepare();
            p.play();
        } else {
            errStreak = 0;
            sink.emit(MainActivity.ev("nerr", "msg", "Lagu tidak bisa diputar. Cek koneksi internet lalu coba lagi.", "final", true));
            p.pause();
        }
    }
}
