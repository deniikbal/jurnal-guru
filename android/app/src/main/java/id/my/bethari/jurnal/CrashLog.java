package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.widget.Button;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.File;
import java.io.PrintWriter;
import java.io.StringWriter;

/** Merekam force close ke berkas agar laporannya bisa dibaca saat aplikasi dibuka lagi. */
public final class CrashLog {

    private static final String FILE = "crash-latest.txt";

    private CrashLog() {
    }

    public static void install(Context ctx) {
        final Thread.UncaughtExceptionHandler previous =
                Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            @Override
            public void uncaughtException(Thread thread, Throwable t) {
                try {
                    StringWriter sw = new StringWriter();
                    sw.append("Time: ").append(new java.text.SimpleDateFormat(
                            "yyyy-MM-dd HH:mm:ss").format(new java.util.Date())).append("\n");
                    sw.append("Thread: ").append(thread.getName()).append("\n\n");
                    t.printStackTrace(new PrintWriter(sw));
                    Throwable cause = t.getCause();
                    while (cause != null) {
                        sw.append("\nCaused by: ").append(cause.toString()).append("\n");
                        cause.printStackTrace(new PrintWriter(sw));
                        cause = cause.getCause();
                    }
                    PrintWriter out = new PrintWriter(new java.io.FileWriter(crashFile(ctx)));
                    out.print(sw.toString());
                    out.close();
                } catch (Throwable ignored) {
                }
                if (previous != null) previous.uncaughtException(thread, t);
            }
        });
    }

    private static File crashFile(Context ctx) {
        return new File(ctx.getFilesDir(), FILE);
    }

    /** Tampilkan laporan crash terakhir bila ada; true berarti ada laporan. */
    public static boolean showIfAny(final Activity activity) {
        final File file = crashFile(activity);
        if (!file.exists() || file.length() == 0) return false;
        String text;
        try {
            java.util.Scanner sc = new java.util.Scanner(file, "UTF-8")
                    .useDelimiter("\\A");
            text = sc.hasNext() ? sc.next() : "";
            sc.close();
        } catch (Throwable t) {
            return false;
        }
        file.delete();
        final String report = text.length() > 6000
                ? text.substring(0, 6000) + "\n... (dipotong)"
                : text;

        ScrollView sv = new ScrollView(activity);
        TextView tv = new TextView(activity);
        tv.setText(text);
        tv.setTextSize(11);
        tv.setTypeface(android.graphics.Typeface.MONOSPACE);
        tv.setPadding(dp(activity, 14), dp(activity, 8), dp(activity, 14), dp(activity, 8));
        tv.setTextIsSelectable(true);
        sv.addView(tv);

        final AlertDialog d = new AlertDialog.Builder(activity)
                .setTitle("Laporan Error Terakhir")
                .setMessage(null)
                .setView(sv)
                .setPositiveButton("Tutup", null)
                .setNeutralButton("Salin", null)
                .create();
        d.show();
        Button neutral = d.getButton(AlertDialog.BUTTON_NEUTRAL);
        if (neutral != null) {
            neutral.setAllCaps(false);
            neutral.setOnClickListener(new android.view.View.OnClickListener() {
                @Override
                public void onClick(android.view.View v) {
                    ClipboardManager cm = (ClipboardManager)
                            activity.getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("crash", report));
                    Toast(activity, "Laporan disalin ke papan klip");
                }
            });
        }
        Button positive = d.getButton(AlertDialog.BUTTON_POSITIVE);
        if (positive != null) positive.setAllCaps(false);
        return true;
    }

    private static void Toast(Context c, String m) {
        android.widget.Toast.makeText(c, m, android.widget.Toast.LENGTH_SHORT).show();
    }

    private static int dp(Context c, int v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }
}
