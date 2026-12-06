package id.gua.afgan;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.ContentObserver;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String HOST = "gua-afgan.invalid";
    private static final int REQ_FILE = 1, REQ_SAVE = 2, REQ_PERM = 10;
    /** Hanya host ini yang boleh dipanggil lewat /x (proxy tanpa CORS). */
    private static final Set<String> PROXY_OK = new HashSet<>(Arrays.asList(
            "rss.applemarketingtools.com", "itunes.apple.com", "lrclib.net", "api.lyrics.ovh"));

    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String pendingText;
    private volatile boolean destroyed;

    private final MusicLibrary library = new MusicLibrary();
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean scanning = new AtomicBoolean();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable rescanTask = this::startScan;
    private ContentObserver observer;
    private NativePlayer nativePlayer;
    private IslandOverlay island;
    private boolean askedNotif;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setBackgroundColor(0xFF0E0F12);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath();
                if (path == null || path.length() < 2) path = "/index.html";
                path = path.substring(1);
                if (path.startsWith("media/")) return serveMedia(path.substring(6), r);
                if (path.startsWith("art/")) return serveArt(path.substring(4), u);
                if (path.equals("x")) return proxy(u);
                if (path.equals("xm")) return proxyMedia(u);
                String type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".jpg") ? "image/jpeg"
                        : path.endsWith(".png") ? "image/png" : "text/html";
                try {
                    return new WebResourceResponse(type, "utf-8", getAssets().open(path));
                } catch (IOException e) {
                    return LocalMedia.notFound(404, "Not Found");
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                } catch (RuntimeException ignored) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                Intent i = p.createIntent();
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(i, REQ_FILE);
                return true;
            }
        });
        nativePlayer = new NativePlayer(getApplicationContext(), library, this::emit);
        island = new IslandOverlay(getApplicationContext(), new IslandOverlay.Ctl() {
            @Override public void toggle() { nativePlayer.toggle(); }
            @Override public void next() { nativePlayer.next(); }
            @Override public void prev() { nativePlayer.prev(); }
        });
        island.setEnabled(getSharedPreferences("nerofy_ui", MODE_PRIVATE).getBoolean("island", true));
        nativePlayer.setIsland(island);
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");

        // Perubahan MediaStore (lagu ditambah/dihapus) memicu pindai ulang, ditunda agar tidak beruntun.
        observer = new ContentObserver(main) {
            @Override public void onChange(boolean selfChange) {
                main.removeCallbacks(rescanTask);
                main.postDelayed(rescanTask, 1500);
            }
        };
        try {
            getContentResolver().registerContentObserver(MusicLibrary.baseUri(), true, observer);
        } catch (RuntimeException ignored) { }

        io.execute(() -> LocalMedia.trimArtCache(getApplicationContext()));
    }

    /* ---------------- Spotify: login PKCE, token disimpan di SharedPreferences ---------------- */

    private static final String SP_REDIRECT = "nerofy://callback";
    private static final String SP_SCOPE = "user-modify-playback-state user-read-playback-state user-read-currently-playing";

    private SharedPreferences sp() { return getSharedPreferences("spotify", MODE_PRIVATE); }

    private static String enc(String s) {
        try { return URLEncoder.encode(s, "UTF-8"); } catch (java.io.UnsupportedEncodingException e) { return ""; }
    }

    private void spStart(String clientId) {
        if (clientId == null || !clientId.matches("[0-9a-fA-F]{32}")) {
            emit(ev("sp", "ok", false, "msg", "Client ID harus 32 karakter huruf/angka."));
            return;
        }
        try {
            byte[] r = new byte[48];
            new SecureRandom().nextBytes(r);
            int flags = Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING;
            String verifier = Base64.encodeToString(r, flags);
            byte[] h = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            String challenge = Base64.encodeToString(h, flags);
            sp().edit().putString("cid", clientId).putString("ver", verifier).apply();
            Uri u = Uri.parse("https://accounts.spotify.com/authorize").buildUpon()
                    .appendQueryParameter("client_id", clientId)
                    .appendQueryParameter("response_type", "code")
                    .appendQueryParameter("redirect_uri", SP_REDIRECT)
                    .appendQueryParameter("code_challenge_method", "S256")
                    .appendQueryParameter("code_challenge", challenge)
                    .appendQueryParameter("scope", SP_SCOPE)
                    .build();
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception e) {
            emit(ev("sp", "ok", false, "msg", "Tidak bisa membuka login Spotify."));
        }
    }

    private void spFinish(Uri d) {
        String code = d.getQueryParameter("code"), err = d.getQueryParameter("error");
        if (code == null) {
            emit(ev("sp", "ok", false, "msg", err == null ? "Login dibatalkan." : "Spotify menolak: " + err));
            return;
        }
        io.execute(() -> {
            SharedPreferences p = sp();
            String r = spPost("grant_type=authorization_code&code=" + enc(code) + "&redirect_uri=" + enc(SP_REDIRECT)
                    + "&client_id=" + enc(p.getString("cid", "")) + "&code_verifier=" + enc(p.getString("ver", "")));
            if (spSave(r)) emit(ev("sp", "ok", true));
            else emit(ev("sp", "ok", false, "msg", "Gagal menukar kode login. Cek Client ID dan Redirect URI."));
        });
    }

    private String spPost(String form) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("https://accounts.spotify.com/api/token").openConnection();
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setConnectTimeout(8000);
            c.setReadTimeout(10000);
            c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            try (OutputStream o = c.getOutputStream()) { o.write(form.getBytes(StandardCharsets.UTF_8)); }
            int code = c.getResponseCode();
            if (code >= 400) return null;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            in.close();
            return bo.toString("UTF-8");
        } catch (IOException | RuntimeException e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private boolean spSave(String json) {
        if (json == null) return false;
        try {
            JSONObject o = new JSONObject(json);
            SharedPreferences.Editor e = sp().edit().putString("at", o.getString("access_token"))
                    .putLong("exp", System.currentTimeMillis() + Math.max(60L, o.optLong("expires_in", 3600) - 60L) * 1000L);
            if (o.has("refresh_token")) e.putString("rt", o.getString("refresh_token"));
            e.apply();
            return true;
        } catch (org.json.JSONException ex) {
            return false;
        }
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        Uri d = i == null ? null : i.getData();
        if (d != null && "nerofy".equals(d.getScheme())) spFinish(d);
    }

    /* ---------------- izin dan pemindaian ---------------- */

    private String audioPermission() {
        return Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_AUDIO : Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private boolean hasAudioPermission() {
        return checkSelfPermission(audioPermission()) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestAudioPermission() {
        // Android 13+: minta juga izin notifikasi agar kontrol pemutar muncul di bilah notifikasi / lock screen.
        if (Build.VERSION.SDK_INT >= 33) {
            askedNotif = true;
            requestPermissions(new String[]{audioPermission(), Manifest.permission.POST_NOTIFICATIONS}, REQ_PERM);
        } else {
            requestPermissions(new String[]{audioPermission()}, REQ_PERM);
        }
    }

    private void askNotificationOnce() {
        if (Build.VERSION.SDK_INT >= 33 && !askedNotif
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            askedNotif = true;
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_PERM + 1);
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code != REQ_PERM) return;
        boolean ok = hasAudioPermission();
        emit(ev("perm", "ok", ok));
        if (ok) startScan();
    }

    /** Pindai MediaStore di thread latar; hasil dikirim ke JS sebagai event. UI tidak menunggu. */
    private void startScan() {
        if (destroyed || !hasAudioPermission() || !scanning.compareAndSet(false, true)) return;
        io.execute(() -> {
            try {
                boolean changed = library.scan(getContentResolver());
                emit(ev("lib", "n", library.size(), "ver", library.version(), "changed", changed));
            } catch (Exception e) {
                emit(ev("libErr", "msg", String.valueOf(e.getMessage())));
            } finally {
                scanning.set(false);
            }
        });
    }

    /** Bangun event JSON: ev("lib", "n", 5) -> {"e":"lib","n":5}. */
    static JSONObject ev(String name, Object... kv) {
        JSONObject o = new JSONObject();
        try {
            o.put("e", name);
            for (int i = 0; i + 1 < kv.length; i += 2) o.put(String.valueOf(kv[i]), kv[i + 1]);
        } catch (org.json.JSONException ignored) { }
        return o;
    }

    /** Kirim event ke JS (aman dipanggil dari thread mana pun). */
    private void emit(JSONObject o) {
        final String js = "window.nat&&nat(" + o + ")";
        runOnUiThread(() -> { if (!destroyed && web != null) web.evaluateJavascript(js, null); });
    }

    /* ---------------- melayani media/cover ke WebView ---------------- */

    private WebResourceResponse serveMedia(String idStr, WebResourceRequest r) {
        try {
            if (!hasAudioPermission()) return LocalMedia.notFound(403, "Forbidden");
            MusicLibrary.Track t = library.get(Long.parseLong(idStr));
            if (t == null) return LocalMedia.notFound(404, "Not Found");
            return LocalMedia.media(this, t.id, t.mime, r.getRequestHeaders().get("Range"));
        } catch (NumberFormatException e) {
            return LocalMedia.notFound(404, "Not Found");
        }
    }

    /** Teruskan GET JSON ke host yang diizinkan, supaya JS tidak terkena CORS. */
    private WebResourceResponse proxy(Uri u) {
        String target = u.getQueryParameter("u");
        if (target == null || target.length() > 1500) return LocalMedia.notFound(400, "Bad Request");
        Uri t = Uri.parse(target);
        if (!"https".equals(t.getScheme()) || t.getHost() == null || !PROXY_OK.contains(t.getHost()))
            return LocalMedia.notFound(403, "Forbidden");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(target).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(10000);
            c.setRequestProperty("User-Agent", "Nerofy/0.5");
            c.setRequestProperty("Accept", "application/json");
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            if (in != null) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0 && bo.size() < 3_000_000) bo.write(buf, 0, n);
                in.close();
            }
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            int status = code >= 400 && code < 600 ? code : 200;
            return new WebResourceResponse("application/json", "utf-8", status, status == 200 ? "OK" : "Error",
                    h, new ByteArrayInputStream(bo.toByteArray()));
        } catch (IOException | RuntimeException e) {
            return LocalMedia.notFound(502, "Bad Gateway");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Proxy untuk audio/gambar (perekam video): host https apa pun, tetapi hanya tipe audio/gambar. */
    private WebResourceResponse proxyMedia(Uri u) {
        String target = u.getQueryParameter("u");
        if (target == null || target.length() > 2000) return LocalMedia.notFound(400, "Bad Request");
        Uri t = Uri.parse(target);
        if (!"https".equals(t.getScheme()) || t.getHost() == null) return LocalMedia.notFound(403, "Forbidden");
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(target).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "Nerofy/0.5");
            int code = c.getResponseCode();
            if (code >= 400) { c.disconnect(); return LocalMedia.notFound(code, "Error"); }
            String mime = c.getContentType();
            if (mime == null) mime = "application/octet-stream";
            int sc = mime.indexOf(';');
            if (sc > 0) mime = mime.substring(0, sc).trim();
            if (!(mime.startsWith("audio/") || mime.startsWith("image/") || mime.equals("application/octet-stream") || mime.equals("video/mp4"))) {
                c.disconnect();
                return LocalMedia.notFound(415, "Unsupported");
            }
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, null, 200, "OK", h, c.getInputStream());
        } catch (IOException | RuntimeException e) {
            return LocalMedia.notFound(502, "Bad Gateway");
        }
    }

    /** Menyimpan video hasil rekam (dikirim JS per potongan base64) ke galeri: Movies/Nerofy. */
    private void saveVideoPart(String name, String b64, boolean last, String mime) {
        io.execute(() -> {
            try {
                java.io.File dir = new java.io.File(getCacheDir(), "rec");
                dir.mkdirs();
                java.io.File f = new java.io.File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f, true)) {
                    o.write(Base64.decode(b64, Base64.DEFAULT));
                }
                if (!last) return;
                if (Build.VERSION.SDK_INT < 29) {
                    f.delete();
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Simpan ke galeri butuh Android 10 ke atas", Toast.LENGTH_LONG).show());
                    return;
                }
                boolean img = mime != null && mime.startsWith("image/");
                android.content.ContentValues v = new android.content.ContentValues();
                v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, f.getName());
                v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime == null || mime.isEmpty() ? "video/mp4" : mime);
                v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, img ? "Pictures/Nerofy" : "Movies/Nerofy");
                Uri dst = getContentResolver().insert(img ? android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI : android.provider.MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                if (dst == null) throw new IOException("insert");
                try (OutputStream os = getContentResolver().openOutputStream(dst);
                     java.io.FileInputStream in = new java.io.FileInputStream(f)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                }
                f.delete();
                runOnUiThread(() -> Toast.makeText(MainActivity.this, (img ? "Gambar tersimpan di Pictures/Nerofy" : "Video tersimpan di Movies/Nerofy"), Toast.LENGTH_LONG).show());
            } catch (IOException | RuntimeException e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Gagal menyimpan video", Toast.LENGTH_LONG).show());
            }
        });
    }

    private WebResourceResponse serveArt(String idStr, Uri u) {
        try {
            if (!hasAudioPermission()) return LocalMedia.notFound(403, "Forbidden");
            long id = Long.parseLong(idStr);
            if (library.get(id) == null) return LocalMedia.notFound(404, "Not Found");
            int size = parseInt(u.getQueryParameter("s"), 256);
            size = Math.max(64, Math.min(1024, size));
            return LocalMedia.art(this, id, size, parseLong(u.getQueryParameter("m"), 0));
        } catch (NumberFormatException e) {
            return LocalMedia.notFound(404, "Not Found");
        }
    }

    private static int parseInt(String s, int d) { try { return s == null ? d : Integer.parseInt(s); } catch (NumberFormatException e) { return d; } }
    private static long parseLong(String s, long d) { try { return s == null ? d : Long.parseLong(s); } catch (NumberFormatException e) { return d; } }

    /* ---------------- siklus hidup ---------------- */

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code == REQ_FILE && picker != null) {
            Uri[] uris = null;
            if (result == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    uris = new Uri[data.getClipData().getItemCount()];
                    for (int n = 0; n < uris.length; n++) uris[n] = data.getClipData().getItemAt(n).getUri();
                } else if (data.getData() != null) {
                    uris = new Uri[]{data.getData()};
                }
            }
            picker.onReceiveValue(uris);
            picker = null;
        } else if (code == REQ_SAVE && result == RESULT_OK && data != null) {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                out.write(pendingText.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this, "Tersimpan", Toast.LENGTH_SHORT).show();
            } catch (IOException e) {
                Toast.makeText(this, "Gagal menyimpan", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override protected void onResume() {
        super.onResume();
        nativePlayer.setVisible(true);
        if (island != null) island.setBackground(false);
    }

    @Override protected void onStop() {
        super.onStop();
        if (island != null) island.setBackground(true);
    }

    @Override protected void onPause() {
        nativePlayer.setVisible(false);
        super.onPause();
    }

    /** JS menutup lembar/pemutar lebih dulu; kalau tidak ada yang terbuka, aplikasi pindah ke latar belakang. */
    @Override public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("window.goBack?goBack():false", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }

    @Override protected void onDestroy() {
        destroyed = true;
        main.removeCallbacksAndMessages(null);
        if (observer != null) getContentResolver().unregisterContentObserver(observer);
        io.shutdownNow();
        if (island != null) island.remove();
        nativePlayer.release(); // PlaybackService sengaja TIDAK dihentikan: musik terus berjalan di latar belakang
        stopService(new Intent(this, PlayService.class));
        web.destroy();
        super.onDestroy();
    }

    /* ---------------- jembatan JS <-> native ---------------- */

    private class Bridge {
        // --- lama ---
        @JavascriptInterface public void playing(boolean on, String title) {
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, PlayService.class).putExtra("title", title);
                try {
                    if (on) startForegroundService(i); else stopService(i);
                } catch (RuntimeException e) {
                    // Android menolak memulai layanan dari latar belakang; musik tetap berjalan selama aplikasi hidup.
                }
            });
        }
        @JavascriptInterface public void save(String name, String text) {
            runOnUiThread(() -> {
                pendingText = text;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name);
                startActivityForResult(i, REQ_SAVE);
            });
        }

        @JavascriptInterface public void copy(String s) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Nerofy", s == null ? "" : s));
            });
        }
        @JavascriptInterface public void share(String s) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, s == null ? "" : s);
                    startActivity(Intent.createChooser(i, "Bagikan lagu"));
                } catch (RuntimeException ignored) { }
            });
        }
        // --- Spotify (token dikelola di sini; JS memanggil Web API dengan token ini) ---
        @JavascriptInterface public boolean spConnected() { return !sp().getString("rt", "").isEmpty(); }
        @JavascriptInterface public String spClientId() { return sp().getString("cid", ""); }
        @JavascriptInterface public void spLogin(String cid) { runOnUiThread(() -> spStart(cid == null ? "" : cid.trim())); }
        @JavascriptInterface public void spLogout() { sp().edit().clear().apply(); }
        @JavascriptInterface public String spToken() {
            SharedPreferences p = sp();
            String at = p.getString("at", "");
            if (!at.isEmpty() && System.currentTimeMillis() < p.getLong("exp", 0)) return at;
            String rt = p.getString("rt", "");
            if (rt.isEmpty()) return "";
            String r = spPost("grant_type=refresh_token&refresh_token=" + enc(rt) + "&client_id=" + enc(p.getString("cid", "")));
            return spSave(r) ? p.getString("at", "") : "";
        }
        @JavascriptInterface public void spOpen() {
            runOnUiThread(() -> {
                try {
                    Intent i = getPackageManager().getLaunchIntentForPackage("com.spotify.music");
                    if (i == null) i = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.spotify.music"));
                    startActivity(i);
                } catch (RuntimeException ignored) { }
            });
        }

        // --- perpustakaan musik (dipanggil dari thread JavaBridge; hanya membaca snapshot di memori) ---
        @JavascriptInterface public boolean hasPermission() { return hasAudioPermission(); }
        @JavascriptInterface public void requestPermission() { runOnUiThread(MainActivity.this::requestAudioPermission); }
        @JavascriptInterface public void rescan() { startScan(); }
        @JavascriptInterface public int count(String q) { return library.count(cap(q)); }
        @JavascriptInterface public String tracks(int offset, int limit, String q) {
            return library.page(Math.max(0, offset), Math.max(0, Math.min(200, limit)), cap(q));
        }
        @JavascriptInterface public String ids(String q) { return library.ids(cap(q)); }
        @JavascriptInterface public String track(String id) {
            try {
                MusicLibrary.Track t = library.get(Long.parseLong(id));
                return t == null ? "" : t.json().toString();
            } catch (NumberFormatException e) {
                return "";
            }
        }

        // --- pemutar native (ExoPlayer di PlaybackService); semua dijalankan di main thread ---
        @JavascriptInterface public boolean nativePlayer() { return true; }
        @JavascriptInterface public void nplay(String idsJson, String startId, boolean shuffle, boolean repeatOne, double speed) {
            if (idsJson == null || idsJson.length() > 4_000_000) return;
            runOnUiThread(() -> { askNotificationOnce(); nativePlayer.play(idsJson, startId, shuffle, repeatOne, speed); });
        }
        @JavascriptInterface public void nplayUrls(String json, String startId, boolean shuffle, boolean repeatOne, double speed) {
            if (json == null || json.length() > 2_000_000) return;
            runOnUiThread(() -> { askNotificationOnce(); nativePlayer.playUrls(json, startId, shuffle, repeatOne, speed); });
        }
        @JavascriptInterface public void ntoggle() { runOnUiThread(() -> nativePlayer.toggle()); }
        @JavascriptInterface public void nnext() { runOnUiThread(() -> nativePlayer.next()); }
        @JavascriptInterface public void nprev() { runOnUiThread(() -> nativePlayer.prev()); }
        @JavascriptInterface public void nseek(double fraction) { runOnUiThread(() -> nativePlayer.seek(fraction)); }
        @JavascriptInterface public void nmode(boolean shuffle, boolean repeatOne) { runOnUiThread(() -> nativePlayer.mode(shuffle, repeatOne)); }
        @JavascriptInterface public void nspeed(double s) { runOnUiThread(() -> nativePlayer.speed(s)); }
        @JavascriptInterface public void nstop() { runOnUiThread(() -> nativePlayer.pause()); }
        @JavascriptInterface public void nsync() { runOnUiThread(() -> nativePlayer.sync()); }
        @JavascriptInterface public void nsleep(int minutes) { runOnUiThread(() -> PlaybackService.sleep(minutes)); }
        @JavascriptInterface public void setEq(String gainsJson) {
            try {
                org.json.JSONArray a = new org.json.JSONArray(gainsJson);
                if (a.length() != 5) return;
                float[] g = new float[5];
                for (int i = 0; i < 5; i++) g[i] = (float) Math.max(-12, Math.min(12, a.getDouble(i)));
                runOnUiThread(() -> PlaybackService.setEq(getApplicationContext(), g));
            } catch (org.json.JSONException ignored) { }
        }

        @JavascriptInterface public void saveVideoChunk(String name, String b64, boolean last, String mime) { saveVideoPart(name, b64, last, mime); }
        @JavascriptInterface public boolean islandOk() { return island != null && island.canShow(); }
        @JavascriptInterface public boolean islandOn() { return getSharedPreferences("nerofy_ui", MODE_PRIVATE).getBoolean("island", true); }
        @JavascriptInterface public void islandAsk() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                } catch (RuntimeException e) {
                    Toast.makeText(MainActivity.this, "Buka Setelan > Aplikasi > Nerofy > Tampil di atas aplikasi lain", Toast.LENGTH_LONG).show();
                }
            });
        }
        @JavascriptInterface public void islandSet(boolean on) {
            getSharedPreferences("nerofy_ui", MODE_PRIVATE).edit().putBoolean("island", on).apply();
            runOnUiThread(() -> { if (island != null) island.setEnabled(on); });
        }
        @JavascriptInterface public void islandLyrics(String json) {
            runOnUiThread(() -> { if (island != null) island.setLyrics(json == null ? "[]" : json); });
        }

        private String cap(String q) { return q == null ? "" : (q.length() > 100 ? q.substring(0, 100) : q); }
    }
}
