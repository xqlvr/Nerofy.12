package id.gua.afgan;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import java.util.ArrayList;

/**
 * Pemilik pemutaran musik lokal: ExoPlayer + MediaSession. Notifikasi media, kontrol lock screen,
 * tombol headset, audio focus, dan "headphone dicabut" ditangani Media3 / sistem, bukan WebView.
 * Berjalan sebagai foreground service (mediaPlayback) selama musik diputar.
 */
@OptIn(markerClass = UnstableApi.class)
public class PlaybackService extends MediaSessionService {
    interface PlayerTask { void run(ExoPlayer p); }

    /** Keluaran float menjaga bit depth > 16 bit (FLAC 24-bit). Matikan jika ada perangkat bermasalah. */
    private static final boolean FLOAT_OUTPUT = true;

    private static volatile PlaybackService instance;
    private static final ArrayList<PlayerTask> pending = new ArrayList<>(); // hanya main thread

    private ExoPlayer player;
    private MediaSession session;
    private EqEngine eq;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable sleepTask;

    /* ---- API statis untuk Activity (main thread) ---- */

    @Nullable static ExoPlayer playerOrNull() {
        PlaybackService s = instance;
        return s == null ? null : s.player;
    }

    static boolean eqSupported() {
        PlaybackService s = instance;
        return s != null && s.eq != null && s.eq.supported();
    }

    /** Jalankan tugas begitu player siap; menyalakan service bila belum hidup. */
    static void start(Context c, PlayerTask task) {
        PlaybackService s = instance;
        if (s != null) { task.run(s.player); return; }
        pending.add(task);
        try {
            c.startService(new Intent(c, PlaybackService.class));
        } catch (RuntimeException e) { // mis. aplikasi di latar belakang; tugas dibatalkan
            pending.clear();
        }
    }

    static void setEq(Context c, float[] g) {
        EqEngine.save(c, g);
        PlaybackService s = instance;
        if (s != null) s.eq.set(g);
    }

    static void sleep(int minutes) {
        PlaybackService s = instance;
        if (s != null) s.setSleep(minutes);
    }

    /* ---- siklus hidup ---- */

    @Override public void onCreate() {
        super.onCreate();
        DefaultRenderersFactory rf = new DefaultRenderersFactory(this).setEnableAudioFloatOutput(FLOAT_OUTPUT);
        player = new ExoPlayer.Builder(this, rf)
                .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true) // audio focus
                .setHandleAudioBecomingNoisy(true)  // jeda saat headphone dicabut
                .setWakeMode(C.WAKE_MODE_NETWORK)   // CPU + Wi-Fi tetap hidup saat layar mati (streaming)
                .build();
        player.setRepeatMode(Player.REPEAT_MODE_ALL);

        eq = new EqEngine(this);
        player.addListener(new Player.Listener() {
            @Override public void onAudioSessionIdChanged(int audioSessionId) { eq.attach(audioSessionId); }
        });
        eq.attach(player.getAudioSessionId());

        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        session = new MediaSession.Builder(this, player).setSessionActivity(pi).build();

        instance = this;
        ArrayList<PlayerTask> run = new ArrayList<>(pending);
        pending.clear();
        for (PlayerTask t : run) {
            try { t.run(player); } catch (RuntimeException ignored) { }
        }
    }

    @Nullable @Override public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return session;
    }

    /** Aplikasi digeser dari recents: lanjut jika sedang memutar, selain itu berhenti. */
    @Override public void onTaskRemoved(@Nullable Intent rootIntent) {
        if (player == null || !player.getPlayWhenReady() || player.getMediaItemCount() == 0) stopSelf();
    }

    @Override public void onDestroy() {
        instance = null;
        handler.removeCallbacksAndMessages(null);
        if (session != null) { session.release(); session = null; }
        if (player != null) { player.release(); player = null; }
        if (eq != null) eq.release();
        super.onDestroy();
    }

    /* ---- sleep timer native: tetap jalan walau aplikasi di latar belakang; volume turun 8 detik terakhir ---- */

    private void setSleep(int minutes) {
        handler.removeCallbacksAndMessages(null);
        sleepTask = null;
        if (player == null) return;
        player.setVolume(1f);
        if (minutes <= 0) return;
        long delay = Math.max(0, minutes * 60_000L - 8_000L);
        sleepTask = () -> fade(0);
        handler.postDelayed(sleepTask, delay);
    }

    private void fade(int step) {
        if (player == null) return;
        if (step >= 20) {
            player.pause();
            player.setVolume(1f);
            sleepTask = null;
            return;
        }
        player.setVolume(1f - step / 20f);
        sleepTask = () -> fade(step + 1);
        handler.postDelayed(sleepTask, 400);
    }
}
