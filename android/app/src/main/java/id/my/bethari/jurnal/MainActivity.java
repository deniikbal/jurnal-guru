package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;

public class MainActivity extends Activity {
    public Api api;

    private FrameLayout content;
    private LinearLayout header;
    private TextView titleView;
    private TextView backView;
    private TextView menuView;
    private View loadingOverlay;
    private TextView loadingText;
    private final ArrayList<Screen> stack = new ArrayList<Screen>();
    private long lastBackAt = 0L;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        api = new Api(this);
        api.setOnUnauthorized(new Runnable() {
            @Override
            public void run() {
                handleUnauthorized();
            }
        });
        buildRoot();

        if (api.isLoggedIn()) {
            showRoot(new DashboardScreen(this));
            verifySession();
        } else {
            showRoot(new LoginScreen(this));
        }
    }

    private void buildRoot() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Ui.PAGE_BG);

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setBackgroundColor(Ui.PETROL);
        header.setGravity(android.view.Gravity.CENTER_VERTICAL);
        header.setPadding(dp(6), 0, dp(6), 0);

        backView = Ui.text(this, "Kembali", 14, Ui.WHITE, true);
        backView.setPadding(dp(10), dp(12), dp(10), dp(12));
        backView.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pop();
            }
        });
        header.addView(backView);

        titleView = Ui.text(this, "Jurnal Guru", 18, Ui.WHITE, true);
        titleView.setSingleLine(true);
        titleView.setEllipsize(android.text.TextUtils.TruncateAt.END);
        header.addView(titleView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        menuView = Ui.text(this, "Menu", 14, Ui.WHITE, true);
        menuView.setPadding(dp(12), dp(12), dp(12), dp(12));
        menuView.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openMenu();
            }
        });
        header.addView(menuView);

        col.addView(header, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));

        content = new FrameLayout(this);
        col.addView(content, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        root.addView(col, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        loadingOverlay = buildLoading();
        root.addView(loadingOverlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
    }

    private View buildLoading() {
        LinearLayout overlay = new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setGravity(android.view.Gravity.CENTER);
        overlay.setBackgroundColor(0xCCF6F4EF);
        overlay.setClickable(true);
        ProgressBar pb = new ProgressBar(this);
        overlay.addView(pb);
        loadingText = Ui.text(this, "Memuat data...", 14, Ui.MUTED, false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        overlay.addView(loadingText, lp);
        overlay.setVisibility(View.GONE);
        return overlay;
    }

    public int dp(float v) {
        return Ui.dp(this, v);
    }

    public void showLoading(String message) {
        loadingText.setText(message == null ? "Memuat data..." : message);
        loadingOverlay.setVisibility(View.VISIBLE);
    }

    public void hideLoading() {
        loadingOverlay.setVisibility(View.GONE);
    }

    public void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    public void showRoot(Screen screen) {
        stack.clear();
        stack.add(screen);
        render();
    }

    public void push(Screen screen) {
        stack.add(screen);
        render();
    }

    public void pop() {
        if (stack.size() <= 1) {
            if (stack.size() == 1 && !(stack.get(0) instanceof LoginScreen) && !(stack.get(0) instanceof DashboardScreen)) {
                showRoot(new DashboardScreen(this));
            }
            return;
        }
        Screen removed = stack.remove(stack.size() - 1);
        removed.onDestroy();
        render();
        Screen top = stack.get(stack.size() - 1);
        top.onShow();
    }

    private void render() {
        if (stack.isEmpty()) return;
        Screen top = stack.get(stack.size() - 1);
        content.removeAllViews();
        View v = top.createView();
        top.rootView = v;
        content.addView(v, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        boolean login = top instanceof LoginScreen;
        header.setVisibility(login ? View.GONE : View.VISIBLE);
        titleView.setText(top.title());
        backView.setVisibility(stack.size() > 1 ? View.VISIBLE : View.GONE);
    }

    public boolean isTop(Screen s) {
        return !stack.isEmpty() && stack.get(stack.size() - 1) == s;
    }

    private void handleUnauthorized() {
        if (!stack.isEmpty() && stack.get(stack.size() - 1) instanceof LoginScreen) {
            return;
        }
        api.clearSession();
        hideLoading();
        showRoot(new LoginScreen(this));
        toast("Sesi berakhir. Silakan masuk kembali.");
    }

    private void verifySession() {
        api.get("/me", new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                JSONObject user = body.optJSONObject("user");
                if (user != null) api.updateUser(user);
            }

            @Override
            public void fail(String message) {
                // 401 ditangani Api lewat onUnauthorized; kegagalan jaringan diabaikan.
            }
        });
    }

    private void openMenu() {
        if (stack.isEmpty() || stack.get(stack.size() - 1) instanceof LoginScreen) return;
        final String[] labels = api.isAdmin()
                ? new String[]{"Beranda", "Jadwal", "Kehadiran", "Jurnal Harian", "Penilaian",
                "Siswa", "Kelas", "Mapel", "Bobot Nilai", "Guru", "Laporan", "Keluar"}
                : new String[]{"Beranda", "Jadwal", "Kehadiran", "Jurnal Harian", "Penilaian", "Keluar"};
        new AlertDialog.Builder(this)
                .setTitle("Menu")
                .setItems(labels, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        String label = labels[which];
                        if ("Beranda".equals(label)) {
                            showRoot(new DashboardScreen(MainActivity.this));
                        } else if ("Keluar".equals(label)) {
                            confirmLogout();
                        } else {
                            openModule(label);
                        }
                    }
                })
                .show();
    }

    public void confirmLogout() {
        Ui.confirm(this, "Keluar", "Keluar dari aplikasi? Anda perlu masuk kembali untuk membuka data.",
                "Keluar", new Runnable() {
                    @Override
                    public void run() {
                        api.clearSession();
                        showRoot(new LoginScreen(MainActivity.this));
                    }
                });
    }

    public void openModule(String label) {
        if (stack.isEmpty() || !(stack.get(0) instanceof DashboardScreen)) {
            stack.clear();
            stack.add(new DashboardScreen(this));
        } else {
            while (stack.size() > 1) {
                Screen removed = stack.remove(stack.size() - 1);
                removed.onDestroy();
            }
        }
        Screen s = createModule(label);
        if (s == null) return;
        stack.add(s);
        render();
    }

    private Screen createModule(String label) {
        if ("Jadwal".equals(label)) return new ScheduleScreen(this);
        if ("Kehadiran".equals(label)) return new AttendanceScreen(this);
        if ("Jurnal Harian".equals(label)) return new JournalScreen(this);
        if ("Penilaian".equals(label)) return new AssessmentScreen(this);
        if ("Siswa".equals(label)) return new StudentsScreen(this);
        if ("Kelas".equals(label)) return new ClassesScreen(this);
        if ("Mapel".equals(label)) return new SubjectsScreen(this);
        if ("Bobot Nilai".equals(label)) return new WeightsScreen(this);
        if ("Guru".equals(label)) return new TeachersScreen(this);
        if ("Laporan".equals(label)) return new ReportsScreen(this);
        return null;
    }

    @Override
    public void onBackPressed() {
        if (stack.size() > 1) {
            pop();
            return;
        }
        if (!stack.isEmpty() && stack.get(0) instanceof LoginScreen) {
            super.onBackPressed();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBackAt < 2000L) {
            finish();
        } else {
            lastBackAt = now;
            toast("Tekan sekali lagi untuk keluar");
        }
    }
}
