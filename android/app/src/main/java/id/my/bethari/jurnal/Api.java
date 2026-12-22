package id.my.bethari.jurnal;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Klien REST API mobile Jurnal Guru. Semua request berjalan di pool thread,
 * hasil dikirim kembali ke main thread.
 */
public class Api {
    public static final String BASE = "https://jurnal.bethari.my.id/api/mobile";
    private static final String PREFS = "jurnal_guru";

    private final Context app;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService pool = Executors.newFixedThreadPool(3);
    private JSONObject optionsCache;
    private Runnable onUnauthorized;

    public interface Cb {
        void ok(JSONObject body);
        void fail(String message);
    }

    public Api(Context ctx) {
        this.app = ctx.getApplicationContext();
    }

    public void setOnUnauthorized(Runnable listener) {
        this.onUnauthorized = listener;
    }

    private SharedPreferences prefs() {
        return app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public String token() {
        return prefs().getString("token", "");
    }

    public String userName() {
        return prefs().getString("name", "");
    }

    public String userEmail() {
        return prefs().getString("email", "");
    }

    public String userRole() {
        return prefs().getString("role", "");
    }

    public boolean isAdmin() {
        return "admin".equals(userRole());
    }

    public boolean isLoggedIn() {
        return token().length() > 0;
    }

    public void saveSession(JSONObject response) {
        String token = response.optString("token", "");
        JSONObject user = response.optJSONObject("user");
        SharedPreferences.Editor ed = prefs().edit();
        ed.putString("token", token);
        if (user != null) {
            ed.putString("name", user.optString("name", ""));
            ed.putString("email", user.optString("email", ""));
            ed.putString("role", user.optString("role", ""));
            ed.putInt("userId", user.optInt("id", 0));
        }
        ed.apply();
    }

    public void updateUser(JSONObject user) {
        if (user == null) return;
        prefs().edit()
                .putString("name", user.optString("name", userName()))
                .putString("email", user.optString("email", userEmail()))
                .putString("role", user.optString("role", userRole()))
                .putInt("userId", user.optInt("id", 0))
                .apply();
    }

    public void clearSession() {
        prefs().edit().clear().apply();
        optionsCache = null;
    }

    public void invalidateOptions() {
        optionsCache = null;
    }

    public void options(final boolean force, final Cb cb) {
        if (!force && optionsCache != null) {
            cb.ok(optionsCache);
            return;
        }
        get("/options", new Cb() {
            @Override
            public void ok(JSONObject body) {
                optionsCache = body;
                cb.ok(body);
            }

            @Override
            public void fail(String message) {
                cb.fail(message);
            }
        });
    }

    public void get(String path, Cb cb) {
        request("GET", path, null, cb);
    }

    public void post(String path, JSONObject body, Cb cb) {
        request("POST", path, body, cb);
    }

    public void put(String path, JSONObject body, Cb cb) {
        request("PUT", path, body, cb);
    }

    public void delete(String path, Cb cb) {
        request("DELETE", path, null, cb);
    }

    public interface BinaryCb {
        void ok(byte[] bytes);
        void fail(String message);
    }

    /** Unduh berkas biner (mis. foto) dengan sesi login. */
    public void getBinary(final String path, final BinaryCb cb) {
        pool.execute(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(BASE + path);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    String t = token();
                    if (t.length() > 0) {
                        conn.setRequestProperty("Authorization", "Bearer " + t);
                    }
                    int code = conn.getResponseCode();
                    InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                    if (code >= 200 && code < 300) {
                        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                        byte[] chunk = new byte[8192];
                        int n;
                        while (is != null && (n = is.read(chunk)) > 0) {
                            buffer.write(chunk, 0, n);
                        }
                        if (is != null) is.close();
                        conn.disconnect();
                        final byte[] bytes = buffer.toByteArray();
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                cb.ok(bytes);
                            }
                        });
                        return;
                    }
                    String text = readAll(is);
                    if (is != null) is.close();
                    conn.disconnect();
                    String msg = "Gagal memuat foto.";
                    if (text != null && text.trim().length() > 0) {
                        try {
                            msg = new JSONObject(text).optString("error", msg);
                        } catch (JSONException ignored) {
                        }
                    }
                    final String failMsg = msg;
                    postMain(new Runnable() {
                        @Override
                        public void run() {
                            cb.fail(failMsg);
                        }
                    });
                } catch (Exception e) {
                    if (conn != null) conn.disconnect();
                    postMain(new Runnable() {
                        @Override
                        public void run() {
                            cb.fail("Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.");
                        }
                    });
                }
            }
        });
    }

    /** Unggah foto (multipart/form-data) dengan sesi login. */
    public void upload(final String path, final byte[] bytes, final String mimeType,
                       final String fileName, final Cb cb) {
        pool.execute(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(BASE + path);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(60000);
                    conn.setDoOutput(true);
                    String t = token();
                    if (t.length() > 0) {
                        conn.setRequestProperty("Authorization", "Bearer " + t);
                    }
                    String boundary = "jurnalguru" + System.currentTimeMillis();
                    conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
                    OutputStream os = conn.getOutputStream();
                    os.write(("--" + boundary + "\r\n"
                            + "Content-Disposition: form-data; name=\"file\"; filename=\""
                            + fileName + "\"\r\n"
                            + "Content-Type: " + mimeType + "\r\n\r\n")
                            .getBytes(StandardCharsets.UTF_8));
                    os.write(bytes);
                    os.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
                    os.flush();
                    os.close();
                    int code = conn.getResponseCode();
                    InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                    String text = readAll(is);
                    if (is != null) is.close();
                    conn.disconnect();
                    JSONObject json = null;
                    if (text != null && text.trim().length() > 0) {
                        try {
                            json = new JSONObject(text);
                        } catch (JSONException ignored) {
                        }
                    }
                    if (code == 401) {
                        final String msg = json != null && json.has("error")
                                ? json.optString("error", "Sesi berakhir. Silakan masuk kembali.")
                                : "Sesi berakhir. Silakan masuk kembali.";
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                cb.fail(msg);
                                if (onUnauthorized != null) onUnauthorized.run();
                            }
                        });
                        return;
                    }
                    if (code >= 200 && code < 300) {
                        final JSONObject result = json != null ? json : new JSONObject();
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                cb.ok(result);
                            }
                        });
                    } else {
                        final String msg = json != null && json.has("error")
                                ? json.optString("error", "Gagal mengunggah foto.")
                                : "Gagal mengunggah foto (HTTP " + code + "). Coba lagi.";
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                cb.fail(msg);
                            }
                        });
                    }
                } catch (Exception e) {
                    if (conn != null) conn.disconnect();
                    postMain(new Runnable() {
                        @Override
                        public void run() {
                            cb.fail("Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.");
                        }
                    });
                }
            }
        });
    }

    public void request(final String method, final String path, final JSONObject body, final Cb cb) {
        pool.execute(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(BASE + path);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod(method);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("Accept", "application/json");
                    conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    String t = token();
                    if (t.length() > 0) {
                        conn.setRequestProperty("Authorization", "Bearer " + t);
                    }
                    if (body != null && !"GET".equals(method)) {
                        conn.setDoOutput(true);
                        byte[] data = body.toString().getBytes(StandardCharsets.UTF_8);
                        OutputStream os = conn.getOutputStream();
                        os.write(data);
                        os.flush();
                        os.close();
                    }
                    int code = conn.getResponseCode();
                    InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                    String text = readAll(is);
                    if (is != null) is.close();
                    conn.disconnect();

                    JSONObject json = null;
                    if (text != null && text.trim().length() > 0) {
                        try {
                            json = new JSONObject(text);
                        } catch (JSONException e) {
                            json = null;
                        }
                    }

                    final boolean isLogin = "/login".equals(path);
                    if (code == 401) {
                        final String msg = json != null && json.has("error")
                                ? json.optString("error", "Sesi berakhir. Silakan masuk kembali.")
                                : (isLogin ? "Email atau password salah." : "Sesi berakhir. Silakan masuk kembali.");
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                if (cb != null) cb.fail(msg);
                                if (!isLogin && onUnauthorized != null) onUnauthorized.run();
                            }
                        });
                        return;
                    }

                    if (code >= 200 && code < 300) {
                        final JSONObject result = json != null ? json : new JSONObject();
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                if (cb != null) cb.ok(result);
                            }
                        });
                    } else {
                        final String msg = json != null && json.has("error")
                                ? json.optString("error", "Permintaan gagal. Coba lagi.")
                                : "Permintaan gagal (HTTP " + code + "). Coba lagi.";
                        postMain(new Runnable() {
                            @Override
                            public void run() {
                                if (cb != null) cb.fail(msg);
                            }
                        });
                    }
                } catch (Exception e) {
                    if (conn != null) conn.disconnect();
                    final String msg = "Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.";
                    postMain(new Runnable() {
                        @Override
                        public void run() {
                            if (cb != null) cb.fail(msg);
                        }
                    });
                }
            }
        });
    }

    private void postMain(Runnable r) {
        main.post(r);
    }

    private static String readAll(InputStream is) throws IOException {
        if (is == null) return "";
        BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = br.readLine()) != null) {
            sb.append(line);
        }
        br.close();
        return sb.toString();
    }
}
