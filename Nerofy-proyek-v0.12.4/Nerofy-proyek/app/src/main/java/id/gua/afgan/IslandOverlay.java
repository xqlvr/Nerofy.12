package id.gua.afgan;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.TextView;
import androidx.media3.exoplayer.ExoPlayer;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;

/**
 * "Pulau dinamis" ala iPhone: gelembung hitam di atas layar yang tampil DI LUAR aplikasi
 * (butuh izin "Tampil di atas aplikasi lain"). Mengembang saat lagu berganti, mengecil lagi setelah beberapa detik.
 * Semua method dipanggil dari main thread.
 */
final class IslandOverlay {
    interface Ctl { void toggle(); void next(); void prev(); }

    private final Context ctx;
    private final WindowManager wm;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Ctl ctl;
    private final float density;
    private final int screenW;

    private FrameLayout root, mini, big;
    private GradientDrawable bg;
    private WindowManager.LayoutParams lp;
    private ImageView artS, artB;
    private TextView title, artist, lyric;
    private ImageButton bPlay;
    private final View[] eq = new View[3];
    private final ObjectAnimator[] eqA = new ObjectAnimator[3];
    private ValueAnimator anim;

    private boolean enabled = true, background = false, added = false, playing = false;
    private float frac = 0f; // 0 = pil kecil, 1 = gelembung besar
    private String curTitle = "", curArtist = "", curArt = "";
    private Bitmap artBmp;
    private double[] lyT = new double[0];
    private String[] lyS = new String[0];
    private int lyIdx = -2;

    private final Runnable collapseTask = new Runnable() { @Override public void run() { morph(0f); } };
    private final Runnable lyricTask = new Runnable() {
        @Override public void run() {
            if (!added) return;
            tickLyric();
            h.postDelayed(this, 350);
        }
    };

    IslandOverlay(Context appCtx, Ctl ctl) {
        this.ctx = appCtx;
        this.ctl = ctl;
        this.wm = (WindowManager) appCtx.getSystemService(Context.WINDOW_SERVICE);
        DisplayMetrics dm = appCtx.getResources().getDisplayMetrics();
        this.density = dm.density;
        this.screenW = dm.widthPixels;
    }

    private int dp(float v) { return Math.round(v * density); }

    boolean canShow() { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx); }

    /* ---------- kendali dari luar ---------- */

    void setEnabled(boolean e) {
        enabled = e;
        if (!e) remove(); else refresh();
    }

    void setBackground(boolean b) {
        background = b;
        if (b) refresh(); else fadeOut();
    }

    void setLyrics(String json) {
        try {
            JSONArray a = new JSONArray(json);
            double[] t = new double[a.length()];
            String[] s = new String[a.length()];
            for (int i = 0; i < a.length(); i++) {
                JSONArray r = a.getJSONArray(i);
                t[i] = r.getDouble(0);
                s[i] = r.getString(1);
            }
            lyT = t; lyS = s; lyIdx = -2;
        } catch (Exception e) {
            lyT = new double[0]; lyS = new String[0]; lyIdx = -2;
        }
    }

    void update(String t, String a, String art, boolean isPlaying) {
        boolean changed = !t.equals(curTitle) || !a.equals(curArtist);
        boolean artChanged = !art.equals(curArt);
        curTitle = t; curArtist = a; curArt = art; playing = isPlaying;
        if (changed) { lyIdx = -2; }
        if (artChanged) { artBmp = null; loadArt(art); }
        if (!shouldShow()) return;
        build();
        applyTexts();
        setEq();
        if (changed) { morph(1f); h.removeCallbacks(collapseTask); h.postDelayed(collapseTask, 4200); }
    }

    void remove() {
        h.removeCallbacks(collapseTask);
        h.removeCallbacks(lyricTask);
        if (anim != null) anim.cancel();
        stopEq();
        if (added) {
            try { wm.removeView(root); } catch (RuntimeException ignored) { }
            added = false;
        }
        frac = 0f;
    }

    /* ---------- internal ---------- */

    private boolean shouldShow() { return enabled && background && canShow() && curTitle.length() > 0; }

    private void refresh() {
        if (!shouldShow()) return;
        build();
        applyTexts();
        setEq();
        morph(1f);
        h.removeCallbacks(collapseTask);
        h.postDelayed(collapseTask, 3000);
    }

    private void fadeOut() {
        if (!added) return;
        h.removeCallbacks(collapseTask);
        root.animate().alpha(0f).setDuration(180).withEndAction(new Runnable() {
            @Override public void run() { if (background) return; remove(); }
        }).start();
    }

    private TextView text(float sp, int color, boolean bold) {
        TextView v = new TextView(ctx);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        v.setTextColor(color);
        v.setSingleLine(true);
        v.setEllipsize(TextUtils.TruncateAt.END);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        return v;
    }

    private static void round(View v, final float r) {
        v.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View view, Outline o) { o.setRoundRect(0, 0, view.getWidth(), view.getHeight(), r); }
        });
        v.setClipToOutline(true);
    }

    private ImageButton btn(int res, View.OnClickListener l) {
        ImageButton b = new ImageButton(ctx);
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.OVAL);
        d.setColor(0x2effffff);
        b.setBackground(d);
        b.setImageResource(res);
        b.setColorFilter(Color.WHITE);
        b.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        b.setPadding(dp(8), dp(8), dp(8), dp(8));
        b.setOnClickListener(l);
        return b;
    }

    private void build() {
        if (added) {
            root.animate().cancel();
            root.setAlpha(1f);
            return;
        }
        root = new FrameLayout(ctx);
        bg = new GradientDrawable();
        bg.setColor(Color.BLACK);
        bg.setCornerRadius(dp(17));
        root.setBackground(bg);
        root.setClipToOutline(true);
        root.setOutlineProvider(ViewOutlineProvider.BACKGROUND);
        root.setElevation(dp(10));

        /* pil kecil: sampul + equalizer */
        mini = new FrameLayout(ctx);
        artS = new ImageView(ctx);
        artS.setScaleType(ImageView.ScaleType.CENTER_CROP);
        artS.setBackgroundColor(0xff222233);
        round(artS, dp(7));
        FrameLayout.LayoutParams a1 = new FrameLayout.LayoutParams(dp(24), dp(24), Gravity.CENTER_VERTICAL | Gravity.START);
        a1.leftMargin = dp(10);
        mini.addView(artS, a1);
        for (int i = 0; i < 3; i++) {
            View bar = new View(ctx);
            GradientDrawable d = new GradientDrawable();
            d.setColor(0xfff4c35a);
            d.setCornerRadius(dp(2));
            bar.setBackground(d);
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(3), dp(14), Gravity.CENTER_VERTICAL | Gravity.END);
            p.rightMargin = dp(12 + i * 6);
            bar.setPivotY(dp(14));
            bar.setScaleY(0.3f);
            mini.addView(bar, p);
            eq[i] = bar;
        }
        root.addView(mini, new FrameLayout.LayoutParams(-1, -1));

        /* gelembung besar */
        big = new FrameLayout(ctx);
        artB = new ImageView(ctx);
        artB.setScaleType(ImageView.ScaleType.CENTER_CROP);
        artB.setBackgroundColor(0xff222233);
        round(artB, dp(13));
        FrameLayout.LayoutParams a2 = new FrameLayout.LayoutParams(dp(54), dp(54), Gravity.TOP | Gravity.START);
        a2.leftMargin = dp(14); a2.topMargin = dp(14);
        big.addView(artB, a2);
        title = text(15, Color.WHITE, true);
        FrameLayout.LayoutParams t1 = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP | Gravity.START);
        t1.leftMargin = dp(80); t1.rightMargin = dp(128); t1.topMargin = dp(16);
        big.addView(title, t1);
        artist = text(12.5f, 0xaaffffff, false);
        FrameLayout.LayoutParams t2 = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP | Gravity.START);
        t2.leftMargin = dp(80); t2.rightMargin = dp(128); t2.topMargin = dp(38);
        big.addView(artist, t2);
        lyric = text(13, 0xfff4c35a, true);
        FrameLayout.LayoutParams t3 = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM | Gravity.START);
        t3.leftMargin = dp(16); t3.rightMargin = dp(16); t3.bottomMargin = dp(14);
        big.addView(lyric, t3);
        ImageButton prev = btn(android.R.drawable.ic_media_previous, new View.OnClickListener() { @Override public void onClick(View v) { ctl.prev(); } });
        bPlay = btn(android.R.drawable.ic_media_pause, new View.OnClickListener() { @Override public void onClick(View v) { ctl.toggle(); } });
        ImageButton next = btn(android.R.drawable.ic_media_next, new View.OnClickListener() { @Override public void onClick(View v) { ctl.next(); } });
        ImageButton[] bs = { prev, bPlay, next };
        for (int i = 0; i < 3; i++) {
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(36), dp(36), Gravity.TOP | Gravity.END);
            p.topMargin = dp(20);
            p.rightMargin = dp(10 + (2 - i) * 40);
            big.addView(bs[i], p);
        }
        big.setAlpha(0f);
        big.setVisibility(View.GONE);
        root.addView(big, new FrameLayout.LayoutParams(-1, -1));

        root.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                h.removeCallbacks(collapseTask);
                if (frac > 0.5f) morph(0f);
                else { morph(1f); h.postDelayed(collapseTask, 6000); }
            }
        });

        lp = new WindowManager.LayoutParams(dp(40), dp(34),
                Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        lp.y = dp(6);
        try {
            wm.addView(root, lp);
            added = true;
            frac = 0f;
            applySize(0f);
            h.removeCallbacks(lyricTask);
            h.post(lyricTask);
        } catch (RuntimeException e) {
            added = false;
        }
    }

    private void applyTexts() {
        if (!added) return;
        title.setText(curTitle);
        artist.setText(curArtist);
        if (artBmp != null) { artS.setImageBitmap(artBmp); artB.setImageBitmap(artBmp); }
        bPlay.setImageResource(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);
        if (lyricIsEmpty()) lyric.setText("");
    }

    private boolean lyricIsEmpty() { return lyT.length == 0; }

    private void setEq() {
        if (!added) return;
        for (int i = 0; i < 3; i++) {
            if (playing) {
                if (eqA[i] == null) {
                    ObjectAnimator o = ObjectAnimator.ofFloat(eq[i], "scaleY", 0.3f, 1f);
                    o.setDuration(380 + i * 120);
                    o.setRepeatCount(ValueAnimator.INFINITE);
                    o.setRepeatMode(ValueAnimator.REVERSE);
                    o.start();
                    eqA[i] = o;
                }
            } else {
                if (eqA[i] != null) { eqA[i].cancel(); eqA[i] = null; }
                eq[i].setScaleY(0.3f);
            }
        }
    }

    private void stopEq() {
        for (int i = 0; i < 3; i++) if (eqA[i] != null) { eqA[i].cancel(); eqA[i] = null; }
    }

    private void tickLyric() {
        if (frac < 0.3f || lyT.length == 0) return;
        ExoPlayer p = PlaybackService.playerOrNull();
        if (p == null) return;
        double pos = p.getCurrentPosition() / 1000.0 + 0.1;
        int k = -1;
        while (k + 1 < lyT.length && lyT[k + 1] <= pos) k++;
        if (k != lyIdx) {
            lyIdx = k;
            lyric.setText(k >= 0 ? lyS[k] : "");
        }
    }

    private void loadArt(final String url) {
        if (!url.startsWith("https://")) return;
        new Thread(new Runnable() {
            @Override public void run() {
                Bitmap b = null;
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(6000);
                    c.setReadTimeout(8000);
                    InputStream in = c.getInputStream();
                    Bitmap raw = BitmapFactory.decodeStream(in);
                    in.close();
                    if (raw != null) b = Bitmap.createScaledBitmap(raw, 200, 200, true);
                } catch (Exception ignored) { }
                final Bitmap res = b;
                h.post(new Runnable() {
                    @Override public void run() {
                        if (res == null || !url.equals(curArt)) return;
                        artBmp = res;
                        if (added) { artS.setImageBitmap(res); artB.setImageBitmap(res); }
                    }
                });
            }
        }).start();
    }

    private void morph(float to) {
        if (!added) return;
        if (anim != null) anim.cancel();
        if (to > 0.5f) big.setVisibility(View.VISIBLE);
        anim = ValueAnimator.ofFloat(frac, to);
        anim.setDuration(to > frac ? 560 : 420);
        anim.setInterpolator(to > frac ? new OvershootInterpolator(0.9f) : new DecelerateInterpolator(1.6f));
        anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            @Override public void onAnimationUpdate(ValueAnimator a) {
                if (!added) return;
                frac = (Float) a.getAnimatedValue();
                applySize(frac);
            }
        });
        anim.start();
    }

    private void applySize(float f) {
        int wMin = dp(126), hMin = dp(34);
        int wBig = Math.min(screenW - dp(24), dp(360)), hBig = dp(116);
        int w = Math.round(wMin + (wBig - wMin) * f);
        int hh = Math.round(hMin + (hBig - hMin) * f);
        float r = dp(17) + (dp(30) - dp(17)) * Math.max(0f, Math.min(1f, f));
        lp.width = Math.max(dp(40), w);
        lp.height = Math.max(dp(30), hh);
        bg.setCornerRadius(r);
        float fc = Math.max(0f, Math.min(1f, f));
        mini.setAlpha(Math.max(0f, 1f - fc * 3f));
        big.setAlpha(Math.max(0f, Math.min(1f, (fc - 0.35f) * 2.2f)));
        if (fc <= 0.01f) big.setVisibility(View.GONE);
        try {
            wm.updateViewLayout(root, lp);
            root.invalidateOutline();
        } catch (RuntimeException ignored) { }
    }
}
