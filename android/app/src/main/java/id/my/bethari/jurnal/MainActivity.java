package id.my.bethari.jurnal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;

public class MainActivity extends Activity {
    public Api api;

    private FrameLayout content;
    private LinearLayout bottomBar;
    private static final String[] BOTTOM_LABELS =
            {"Beranda", "Jadwal", "Presensi", "Jurnal", "Lainnya"};
    private final View[] bottomItems = new View[BOTTOM_LABELS.length];
    private LinearLayout header;
    private TextView titleView;
    private ImageView backView;
    private ImageView menuView;
    private View loadingOverlay;
    private TextView loadingText;
    private final ArrayList<Screen> stack = new ArrayList<Screen>();
    private long lastBackAt = 0L;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CrashLog.install(this);
        api = new Api(this);
        api.setOnUnauthorized(new Runnable() {
            @Override
            public void run() {
                handleUnauthorized();
            }
        });
        buildRoot();

        checkUpdateOnStart();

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

        // Topbar portal: terang di atas latar halaman, ikon & judul gelap.
        header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setBackgroundColor(Ui.PAGE_BG);
        header.setGravity(android.view.Gravity.CENTER_VERTICAL);
        header.setPadding(dp(2), dp(4), dp(2), dp(4));

        backView = new ImageView(this);
        backView.setImageResource(R.drawable.ic_nav_back);
        backView.setColorFilter(Ui.TEXT);
        backView.setScaleType(ImageView.ScaleType.CENTER);
        backView.setPadding(dp(10), dp(10), dp(10), dp(10));
        backView.setContentDescription("Kembali");
        backView.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pop();
            }
        });
        header.addView(backView, new LinearLayout.LayoutParams(dp(44), dp(44)));

        titleView = Ui.text(this, "Jurnal Guru", 18, Ui.TEXT, true);
        titleView.setTypeface(Ui.fontBold(this));
        titleView.setSingleLine(true);
        titleView.setPadding(dp(4), 0, 0, 0);
        titleView.setEllipsize(android.text.TextUtils.TruncateAt.END);
        header.addView(titleView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        menuView = new ImageView(this);
        menuView.setImageResource(R.drawable.ic_nav_menu);
        menuView.setColorFilter(Ui.TEXT);
        menuView.setScaleType(ImageView.ScaleType.CENTER);
        menuView.setPadding(dp(10), dp(10), dp(10), dp(10));
        menuView.setContentDescription("Menu");
        menuView.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openMenu();
            }
        });
        header.addView(menuView, new LinearLayout.LayoutParams(dp(44), dp(44)));

        TypedValue tv = new TypedValue();
        if (getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, tv, true)) {
            backView.setBackgroundResource(tv.resourceId);
            menuView.setBackgroundResource(tv.resourceId);
        }
        backView.setFocusable(true);
        menuView.setFocusable(true);

        col.addView(header, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));
        View hairline = new View(this);
        hairline.setBackgroundColor(Ui.BORDER);
        col.addView(hairline, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(1))));

        content = new FrameLayout(this);
        col.addView(content, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        bottomBar = new LinearLayout(this);
        bottomBar.setOrientation(LinearLayout.HORIZONTAL);
        bottomBar.setBackgroundColor(0xE6FFFFFF); // bg-card/92 portal
        bottomBar.setElevation(dp(3));
        for (int i = 0; i < BOTTOM_LABELS.length; i++) {
            final String label = BOTTOM_LABELS[i];
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(android.view.Gravity.CENTER);
            item.setPadding(dp(2), dp(6), dp(2), dp(7));
            View indicator = new View(this);
            indicator.setBackground(Ui.round(this, Ui.PETROL, 0, 2));
            indicator.setVisibility(View.GONE);
            LinearLayout.LayoutParams indLp = new LinearLayout.LayoutParams(dp(18), dp(3));
            item.addView(indicator, indLp);
            ImageView icon = new ImageView(this);
            icon.setImageResource(Common.moduleIcon(label));
            LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(dp(22), dp(22));
            icon.setLayoutParams(ilp);
            TextView labelView = Ui.text(this, label, 10, Ui.MUTED, false);
            labelView.setSingleLine(true);
            LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            flp.topMargin = dp(3);
            item.addView(icon);
            item.addView(labelView, flp);
            item.setTag(labelView);
            item.setContentDescription(label);
            TypedValue tvi = new TypedValue();
            if (getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, tvi, true)) {
                item.setBackgroundResource(tvi.resourceId);
            }
            item.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    onBottomNav(label);
                }
            });
            bottomBar.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            bottomItems[i] = item;
        }
        col.addView(bottomBar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));

        root.addView(col, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        loadingOverlay = buildLoading();
        root.addView(loadingOverlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        CrashLog.showIfAny(this);
    }

    private View buildLoading() {
        LinearLayout overlay = new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setGravity(android.view.Gravity.CENTER);
        overlay.setBackgroundColor(0xCCF4F6FB);
        overlay.setClickable(true);
        ProgressBar pb = new ProgressBar(this);
        overlay.addView(pb);
        loadingText = Ui.text(this, "Memuat data...", 14, Ui.MUTED, false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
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
        bottomBar.setVisibility(login ? View.GONE : View.VISIBLE);
        titleView.setText(top.title());
        backView.setVisibility(stack.size() > 1 ? View.VISIBLE : View.GONE);
        updateBottomNav(top);
    }

    private void updateBottomNav(Screen top) {
        for (int i = 0; i < BOTTOM_LABELS.length; i++) {
            View item = bottomItems[i];
            if (item == null) continue;
            boolean active = isActiveBottom(BOTTOM_LABELS[i], top);
            TextView labelView = (TextView) item.getTag();
            View indicator = ((ViewGroup) item).getChildAt(0);
            indicator.setVisibility(active ? View.VISIBLE : View.GONE);
            ImageView icon = (ImageView) ((ViewGroup) item).getChildAt(1);
            int color = active ? Ui.PETROL : Ui.MUTED;
            labelView.setTextColor(color);
            labelView.setTypeface(active ? Ui.fontBold(this) : labelView.getTypeface());
            icon.setColorFilter(color);
        }
    }

    private boolean isActiveBottom(String label, Screen top) {
        if ("Beranda".equals(label)) return top instanceof DashboardScreen;
        if ("Jadwal".equals(label)) return top instanceof ScheduleScreen;
        if ("Presensi".equals(label)) {
            return top instanceof AttendanceScreen || top instanceof AttendanceFormScreen;
        }
        if ("Jurnal".equals(label)) {
            return top instanceof JournalScreen || top instanceof JournalFormScreen;
        }
        return false;
    }

    private void onBottomNav(String label) {
        if (stack.isEmpty() || stack.get(stack.size() - 1) instanceof LoginScreen) return;
        if ("Lainnya".equals(label)) {
            openMenu();
            return;
        }
        if ("Beranda".equals(label)) {
            if (!(stack.get(stack.size() - 1) instanceof DashboardScreen)) {
                showRoot(new DashboardScreen(this));
            }
            return;
        }
        String target = "Jurnal".equals(label) ? "Jurnal Harian"
                : "Presensi".equals(label) ? "Kehadiran" : label;
        if (isActiveBottom(label, stack.get(stack.size() - 1))) return;
        openModule(target);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        try {
            if (!stack.isEmpty()) stack.get(stack.size() - 1).onActivityResult(requestCode, resultCode, data);
        } catch (Throwable t) {
            StringBuilder sb = new StringBuilder("Gagal: ").append(t.toString());
            StackTraceElement[] st = t.getStackTrace();
            if (st.length > 0) {
                String cls = st[0].getClassName().replaceFirst("^.*\\.", "");
                sb.append(" @ ").append(cls).append(".").append(st[0].getMethodName())
                  .append(":").append(st[0].getLineNumber());
            }
            toast(sb.toString());
        }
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

    /** Cek otomatis saat app dibuka; dialog hanya untuk versi yang belum ditolak. */
    private void checkUpdateOnStart() {
        final int dismissed = getSharedPreferences("jurnal_guru_update", MODE_PRIVATE)
                .getInt("dismissedVersion", 0);
        UpdateChecker.check(this, new UpdateChecker.Cb() {
            @Override
            public void onChecked(JSONObject info, String error) {
                if (info == null) return;
                int latest = info.optInt("versionCode", 0);
                if (latest <= BuildInfo.VERSION_CODE || latest == dismissed) return;
                UpdateChecker.showAvailable(MainActivity.this, info, true);
            }
        });
    }

    /** Cek manual lewat menu, selalu menampilkan hasilnya. */
    public void checkUpdateNow() {
        UpdateChecker.check(this, new UpdateChecker.Cb() {
            @Override
            public void onChecked(JSONObject info, String error) {
                if (info == null) {
                    toast("Tidak bisa mengecek pembaruan. Periksa koneksi internet.");
                    return;
                }
                int latest = info.optInt("versionCode", 0);
                if (latest > BuildInfo.VERSION_CODE) {
                    UpdateChecker.showAvailable(MainActivity.this, info, false);
                } else {
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle("Pembaruan")
                            .setMessage("Aplikasi sudah terbaru: versi " + BuildInfo.VERSION_NAME + ".")
                            .setPositiveButton("Oke", null)
                            .show();
                }
            }
        });
    }

    public void showAbout() {
        new AlertDialog.Builder(this)
                .setTitle("Tentang Jurnal Guru")
                .setMessage("Jurnal Guru versi " + BuildInfo.VERSION_NAME
                        + " (versionCode " + BuildInfo.VERSION_CODE + ").\n\n"
                        + "Aplikasi untuk mencatat jadwal, jurnal harian, kehadiran, "
                        + "penilaian, dan laporan guru.")
                .setPositiveButton("Tutup", null)
                .show();
    }

    public void openMenu() {
        if (stack.isEmpty() || stack.get(stack.size() - 1) instanceof LoginScreen) return;
        final String[] labels = api.isAdmin()
                ? new String[]{"Beranda", "Jadwal", "Kehadiran", "Jurnal", "Penilaian", "Siswa",
                "Kelas", "Mapel", "Bobot Nilai", "Guru", "Laporan", "Cek pembaruan", "Tentang", "Keluar"}
                : new String[]{"Beranda", "Jadwal", "Kehadiran", "Jurnal", "Penilaian", "Siswa", "Cek pembaruan", "Tentang", "Keluar"};
        final AlertDialog[] holder = new AlertDialog[1];
        LinearLayout box = Ui.column(this, 0);
        box.setPadding(dp(8), dp(2), dp(8), dp(2));
        for (int i = 0; i < labels.length; i += 4) {
            LinearLayout row = Ui.row(this);
            row.setGravity(android.view.Gravity.TOP);
            LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rlp.topMargin = dp(2);
            for (int c = 0; c < 4; c++) {
                int idx = i + c;
                if (idx >= labels.length) {
                    row.addView(new View(this),
                            new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    continue;
                }
                final String label = labels[idx];
                LinearLayout tile = Common.menuGridItem(this, label, Common.moduleIcon(label),
                        new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                if (holder[0] != null) holder[0].dismiss();
                                openMenuLabel(label);
                            }
                        });
                row.addView(tile, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            box.addView(row, rlp);
        }
        ScrollView sv = new ScrollView(this);
        sv.addView(box);
        AlertDialog d = new AlertDialog.Builder(this)
                .setTitle("Menu")
                .setView(sv)
                .setNegativeButton("Tutup", null)
                .create();
        holder[0] = d;
        d.show();
    }

    private void openMenuLabel(String label) {
        if ("Beranda".equals(label)) {
            showRoot(new DashboardScreen(MainActivity.this));
        } else if ("Cek pembaruan".equals(label)) {
            checkUpdateNow();
        } else if ("Tentang".equals(label)) {
            showAbout();
        } else if ("Keluar".equals(label)) {
            confirmLogout();
        } else {
            openModule("Jurnal".equals(label) ? "Jurnal Harian" : label);
        }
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
