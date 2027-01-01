package id.my.bethari.jurnal;

import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

public class UpdateChecker {
    private static final String TAG = "JurnalUpdate";
    private static final String VERSION_URL =
            "https://jurnal.bethari.my.id/downloads/version.json";
    private static final int TIMEOUT_MS = 8000;

    public interface Cb {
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
                        StringBuilder sb = new StringBuilder();
                        byte[] buf = new byte[4096];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            sb.append(new String(buf, 0, n, StandardCharsets.UTF_8));
                        }
                        in.close();
                        conn.disconnect();
                        if (sb.length() > 0) {
                            info = new JSONObject(sb.toString());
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
                .setPositiveButton("Pasang sekarang", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        install(ctx, info);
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

    private static void install(final Context ctx, final JSONObject info) {
        final String url = info.optString("apkUrl", "");
        final String expected = info.optString("sha256", "");
        final String name = info.optString("versionName", BuildInfo.VERSION_NAME);
        if (url.length() == 0) {
            Toast.makeText(ctx, "Link unduh tidak tersedia.", Toast.LENGTH_LONG).show();
            return;
        }

        final File target = new File(ctx.getCacheDir(), "update.apk");
        try { if (target.exists()) target.delete(); } catch (Exception ignored) { }

        LinearLayout box = new LinearLayout(ctx);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(Ui.dp(ctx, 24), Ui.dp(ctx, 8), Ui.dp(ctx, 24), Ui.dp(ctx, 8));
        final ProgressBar bar = new ProgressBar(ctx, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.setProgress(0);
        box.addView(bar);
        final TextView msg = Ui.text(ctx, "Mengunduh versi " + name + " ... 0%", 14, Ui.MUTED, false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(ctx, 8);
        box.addView(msg, lp);

        final AlertDialog dialog = new AlertDialog.Builder(ctx)
                .setTitle("Memasang pembaruan")
                .setView(box)
                .setCancelable(false)
                .show();

        new Thread(new Runnable() {
            @Override
            public void run() {
                boolean ok = false;
                String err = null;
                MessageDigest md = null;
                try { md = MessageDigest.getInstance("SHA-256"); } catch (Exception ignored) { }
                try {
                    HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestMethod("GET");
                    conn.setInstanceFollowRedirects(true);
                    int code = conn.getResponseCode();
                    if (code != 200) {
                        err = "HTTP " + code;
                    } else {
                        int total = conn.getContentLength();
                        InputStream in = conn.getInputStream();
                        FileOutputStream out = new FileOutputStream(target);
                        byte[] buf = new byte[8192];
                        int n;
                        long done = 0;
                        while ((n = in.read(buf)) > 0) {
                            out.write(buf, 0, n);
                            if (md != null) md.update(buf, 0, n);
                            done += n;
                            if (total > 0) {
                                final int pct = (int) (done * 100L / total);
                                new Handler(Looper.getMainLooper()).post(new Runnable() {
                                    @Override
                                    public void run() {
                                        bar.setProgress(pct);
                                        msg.setText("Mengunduh versi " + name + " ... " + pct + "%");
                                    }
                                });
                            }
                        }
                        out.close();
                        in.close();
                        conn.disconnect();
                        ok = true;
                    }
                } catch (Throwable t) {
                    err = t.getMessage() == null ? t.toString() : t.getMessage();
                }

                if (ok && expected.length() > 0 && md != null) {
                    StringBuilder hex = new StringBuilder();
                    for (byte b : md.digest()) {
                        String h = Integer.toHexString(0xFF & b);
                        if (h.length() == 1) hex.append('0');
                        hex.append(h);
                    }
                    if (!expected.equalsIgnoreCase(hex.toString())) {
                        ok = false;
                        err = "Hash tidak cocok, unduhan rusak.";
                    }
                }

                final boolean okF = ok;
                final String errF = err;
                new Handler(Looper.getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        try { dialog.dismiss(); } catch (Exception ignored) { }
                        if (!okF) {
                            try { target.delete(); } catch (Exception ignored) { }
                            Toast.makeText(ctx, "Gagal memasang: " + errF, Toast.LENGTH_LONG).show();
                            return;
                        }
                        Uri uri = UpdateProvider.CONTENT_URI;
                        Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
                        intent.setDataAndType(uri, "application/vnd.android.package-archive");
                        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        intent.putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true);
                        try {
                            ctx.startActivity(intent);
                        } catch (Throwable t) {
                            Toast.makeText(ctx, "Tidak bisa memasang otomatis. Aktifkan instalasi aplikasi asing untuk Jurnal Guru di pengaturan.", Toast.LENGTH_LONG).show();
                        }
                    }
                });
            }
        }).start();
    }
}
