package id.my.bethari.jurnal;

import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.DialogInterface;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Pengecekan pembaruan versi. Versi terbaru dibaca dari file statis
 * /downloads/version.json di server; APK diunduh lewat DownloadManager.
 */
public class UpdateChecker {
    private static final String TAG = "JurnalUpdate";
    private static final String VERSION_URL =
            "https://jurnal.bethari.my.id/downloads/version.json";
    private static final int TIMEOUT_MS = 8000;

    public interface Cb {
        /** info null berarti pengecekan gagal atau tidak ada versi baru. */
        void onChecked(JSONObject info, String error);
    }

    public static void check(final Context ctx, final Cb cb) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                JSONObject info = null;
                String error = null;
                try {
                    HttpURLConnection conn =
                            (HttpURLConnection) new URL(VERSION_URL).openConnection();
                    conn.setConnectTimeout(TIMEOUT_MS);
                    conn.setReadTimeout(TIMEOUT_MS);
                    conn.setRequestMethod("GET");
                    conn.setRequestProperty("Accept", "application/json");
                    conn.setInstanceFollowRedirects(true);
                    int code = conn.getResponseCode();
                    if (code == 200) {
                        InputStream in = conn.getInputStream();
                        String text = readAll(in);
                        if (in != null) try { in.close(); } catch (Exception ignored) { }
                        conn.disconnect();
                        if (text != null && text.length() > 0) {
                            info = new JSONObject(text);
                        }
                    } else {
                        error = "HTTP " + code;
                    }
                } catch (Throwable t) {
                    error = t.getMessage() == null ? t.toString() : t.getMessage();
                }
                final JSONObject infoF = info;
                final String errorF = error;
                new Handler(Looper.getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        cb.onChecked(infoF, errorF);
                    }
                });
            }
        }).start();
    }

    private static String readAll(InputStream in) throws Exception {
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(in, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        char[] buf = new char[4096];
        int n;
        while ((n = reader.read(buf)) > 0) {
            sb.append(buf, 0, n);
        }
        reader.close();
        return sb.toString();
    }

    /** Menampilkan dialog unduh bila ada versi lebih baru dari yang terpasang. */
    public static void showAvailable(final Context ctx, final JSONObject info, final boolean auto) {
        String name = info.optString("versionName", "versi baru");
        String notes = info.optString("notes", "");
        StringBuilder message = new StringBuilder();
        message.append("Ada pembaruan Jurnal Guru ").append(name).append(".");
        if (notes.length() > 0) {
            message.append("\n\n").append(notes);
        }
        message.append("\n\nVersi yang terpasang: ")
                .append(BuildInfo.VERSION_NAME)
                .append(" (").append(BuildInfo.VERSION_CODE).append(").");

        new AlertDialog.Builder(ctx)
                .setTitle("Pembaruan tersedia")
                .setMessage(message.toString())
                .setPositiveButton("Unduh", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        download(ctx, info);
                    }
                })
                .setNegativeButton("Nanti", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        if (auto) {
                            ctx.getSharedPreferences("jurnal_guru_update",
                                    Context.MODE_PRIVATE).edit()
                                    .putInt("dismissedVersion", info.optInt("versionCode", 0))
                                    .apply();
                        }
                    }
                })
                .show();
    }

    private static void download(final Context ctx, final JSONObject info) {
        String url = info.optString("apkUrl", "");
        if (url.length() == 0) {
            Toast.makeText(ctx, "Link unduh tidak tersedia.", Toast.LENGTH_LONG).show();
            return;
        }
        String name = info.optString("versionName", BuildInfo.VERSION_NAME);
        DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
        req.setTitle("Jurnal Guru " + name);
        req.setDescription("Unduh aplikasi Jurnal Guru versi " + name + ".");
        req.setMimeType("application/vnd.android.package-archive");
        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        req.setDestinationInExternalPublicDir(
                Environment.DIRECTORY_DOWNLOADS, "jurnal-guru-" + name + ".apk");
        req.addRequestHeader("Accept", "*/*");

        DownloadManager manager = (DownloadManager) ctx.getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            Toast.makeText(ctx, "Unduh tidak bisa dimulai.", Toast.LENGTH_LONG).show();
            return;
        }
        manager.enqueue(req);
        Toast.makeText(ctx, "Unduh dimulai. Setelah selesai, buka berkas di folder Download dan izinkan instalasi.",
                Toast.LENGTH_LONG).show();
    }
}
