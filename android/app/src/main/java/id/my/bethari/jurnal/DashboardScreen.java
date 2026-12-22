package id.my.bethari.jurnal;

import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Beranda gaya portal Rekapin: sapaan, kartu "Hari ini" (jam besar + pil status), statistik, menu. */
public class DashboardScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private TextView clockView;
    private final Handler tickHandler = new Handler(Looper.getMainLooper());
    private boolean ticking = false;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!ticking || clockView == null) return;
            Calendar now = Calendar.getInstance();
            String hh = pad(now.get(Calendar.HOUR_OF_DAY));
            String mm = pad(now.get(Calendar.MINUTE));
            String ss = pad(now.get(Calendar.SECOND));
            clockView.setText(hh + ":" + mm + ":" + ss);
            tickHandler.postDelayed(this, 1000L);
        }
    };

    private static String pad(int v) {
        return v < 10 ? "0" + v : String.valueOf(v);
    }

    public DashboardScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Beranda";
    }

    @Override
    public View createView() {
        LinearLayout page = Ui.column(host, 12);
        page.setBackgroundColor(Ui.PAGE_BG);
        content = Ui.column(host, 0);
        page.addView(content);
        scroll = Ui.scroll(host, page);
        load();
        return scroll;
    }

    @Override
    public void onDestroy() {
        ticking = false;
        tickHandler.removeCallbacks(tickRunnable);
    }

    private void load() {
        content.removeAllViews();
        host.showLoading("Memuat dashboard...");
        api.get("/dashboard", new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                render(body);
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                content.removeAllViews();
                content.addView(errorView(message, new Runnable() {
                    @Override
                    public void run() {
                        load();
                    }
                }));
            }
        });
    }

    private void startClock() {
        clockView = new TextView(host);
        clockView.setTextSize(25);
        clockView.setTextColor(Ui.TEXT);
        clockView.setTypeface(android.graphics.Typeface.MONOSPACE, android.graphics.Typeface.BOLD);
        clockView.setIncludeFontPadding(false);
        ticking = true;
        tickHandler.post(tickRunnable);
    }

    private static String greeting() {
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (h < 11) return "Selamat pagi,";
        if (h < 15) return "Selamat siang,";
        if (h < 18) return "Selamat sore,";
        return "Selamat malam,";
    }

    private void render(JSONObject body) {
        JSONObject stats = body.optJSONObject("stats");
        if (stats == null) stats = new JSONObject();
        JSONArray todaySchedule = body.optJSONArray("todaySchedule");
        int todayMissing = Ui.intVal(body, "todayMissing", 0);
        int scheduleCount = todaySchedule == null ? 0 : todaySchedule.length();
        int filled = Math.max(0, scheduleCount - todayMissing);

        // ===== Kartu sapaan (greeting) =====
        LinearLayout greet = Ui.card(host);
        greet.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout greetMain = Ui.row(host);
        greetMain.setGravity(Gravity.CENTER_VERTICAL);

        String name = api.userName();
        String initials = initialsOf(name);
        TextView avatar = new TextView(host);
        avatar.setText(initials);
        avatar.setTextSize(18);
        avatar.setTextColor(Ui.PETROL);
        avatar.setTypeface(Ui.fontBold(host));
        avatar.setGravity(Gravity.CENTER);
        avatar.setBackground(Ui.round(host, Ui.PETROL_SOFT, 0, 28));
        LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(dp(56), dp(56));
        alp.rightMargin = dp(12);
        greetMain.addView(avatar, alp);

        LinearLayout greetCol = Ui.column(host, 0);
        greetCol.addView(Ui.text(host, greeting(), 11.5f, Ui.HINT, false));
        TextView nameView = Ui.text(host, name, 17, Ui.TEXT, true);
        nameView.setTypeface(Ui.fontBold(host));
        nameView.setSingleLine(true);
        nameView.setEllipsize(android.text.TextUtils.TruncateAt.END);
        greetCol.addView(nameView);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.topMargin = dp(4);
        greetCol.addView(Ui.badge(host, api.isAdmin() ? "Administrator" : "Guru",
                Ui.PETROL_SOFT, Ui.PETROL), rlp);
        greetMain.addView(greetCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        greet.addView(greetMain);

        TextView dateBadge = Ui.text(host, Ui.longDate(Common.today()), 11, Ui.MUTED, false);
        LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        dlp.topMargin = dp(8);
        greet.addView(dateBadge, dlp);
        content.addView(greet);

        // ===== Kartu "Hari ini": jam besar + status jurnal =====
        LinearLayout hero = Ui.card(host);
        hero.setPadding(dp(16), dp(14), dp(16), dp(0));

        LinearLayout heroTop = Ui.row(host);
        LinearLayout heroLeft = Ui.column(host, 0);
        heroLeft.addView(sectionLbl("HARI INI"));
        TextView dateView = Ui.text(host, Ui.longDate(Common.today()), 14, Ui.TEXT, true);
        LinearLayout.LayoutParams dvp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        dvp.topMargin = dp(2);
        heroLeft.addView(dateView, dvp);
        heroTop.addView(heroLeft, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        LinearLayout heroRight = Ui.column(host, 0);
        heroRight.setGravity(Gravity.END);
        heroRight.addView(rightLbl("WAKTU WIB"));
        startClock();
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        clp.topMargin = dp(2);
        heroRight.addView(clockView, clp);
        heroTop.addView(heroRight, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        hero.addView(heroTop);

        // Pil status jurnal (gaya a-status portal: titik warna + teks)
        LinearLayout pillRow = Ui.row(host);
        pillRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        plp.topMargin = dp(12);

        int accent;
        String pillText;
        String pillSub;
        int tileBg;
        int tileIcon;
        if (scheduleCount == 0) {
            accent = Ui.MUTED;
            tileBg = Ui.MUTED_BG;
            tileIcon = Ui.MUTED;
            pillText = "Tidak ada jadwal";
            pillSub = "Tidak ada jadwal mengajar hari ini.";
        } else if (todayMissing > 0) {
            accent = Ui.WARNING;
            tileBg = Ui.WARNING_BG;
            tileIcon = Ui.WARNING;
            pillText = "Belum lengkap";
            pillSub = todayMissing + " jadwal belum diisi jurnal.";
        } else {
            accent = Ui.SUCCESS;
            tileBg = Ui.SUCCESS_BG;
            tileIcon = Ui.SUCCESS;
            pillText = "Jurnal lengkap";
            pillSub = "Semua jadwal sudah diisi jurnal. Kerja bagus!";
        }

        View dot = new View(host);
        dot.setBackground(Ui.round(host, accent, 0, 4));
        LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
        dotLp.rightMargin = dp(6);
        pillRow.addView(dot, dotLp);
        TextView pill = Ui.text(host, pillText, 14, accent, true);
        pill.setTypeface(Ui.fontBold(host));
        pillRow.addView(pill);
        hero.addView(pillRow, plp);

        LinearLayout pillSubRow = Ui.row(host);
        TextView pillSubView = Ui.text(host, pillSub, 11.5f, Ui.MUTED, false);
        LinearLayout.LayoutParams pslp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pslp.topMargin = dp(2);
        pillSubRow.addView(pillSubView, pslp);
        hero.addView(pillSubRow, pslp);

        LinearLayout heroBody = Ui.row(host);
        heroBody.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams hblp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hblp.topMargin = dp(10);
        heroBody.addView(Ui.iconBox(host, R.drawable.ic_journal, 40, 20, tileBg, tileIcon),
                new LinearLayout.LayoutParams(dp(40), dp(40)));

        LinearLayout infoCol = Ui.column(host, 0);
        LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ilp.leftMargin = dp(10);
        JSONObject nextSchedule = body.optJSONObject("nextSchedule");
        TextView next = Ui.text(host, nextSchedule != null
                        ? "Jadwal berikutnya: " + Ui.str(nextSchedule, "mapel") + " · "
                        + Ui.str(nextSchedule, "classroom") + " · Jam ke-"
                        + Ui.intVal(nextSchedule, "jamKe", 0) + " · "
                        + Ui.str(nextSchedule, "jamMulai") + "–" + Ui.str(nextSchedule, "jamSelesai")
                        : "Belum ada jadwal lagi hari ini.",
                11.5f, Ui.MUTED, false);
        next.setMaxLines(2);
        next.setEllipsize(android.text.TextUtils.TruncateAt.END);
        infoCol.addView(next);
        TextView filledView = Ui.text(host, "Jurnal terisi hari ini: " + filled + " dari "
                + scheduleCount + " jadwal", 11.5f, Ui.MUTED, false);
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.topMargin = dp(2);
        infoCol.addView(filledView, flp);
        heroBody.addView(infoCol, ilp);
        hero.addView(heroBody, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Garis perforasi tiket
        View perf = new View(host);
        perf.setBackgroundResource(R.drawable.a_perf);
        LinearLayout.LayoutParams perfp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(2));
        perfp.topMargin = dp(10);
        hero.addView(perf, perfp);

        LinearLayout actions = Ui.row(host);
        actions.setGravity(Gravity.END);
        actions.setPadding(0, dp(8), 0, dp(10));
        actions.addView(Ui.smallButton(host, "Isi jurnal", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                host.openModule("Jurnal Harian");
            }
        }));
        LinearLayout.LayoutParams klp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        klp.leftMargin = dp(6);
        actions.addView(Ui.smallButton(host, "Isi kehadiran", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                host.openModule("Kehadiran");
            }
        }), klp);
        hero.addView(actions, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        content.addView(hero);

        // ===== Jadwal hari ini =====
        Common.addSectionHeader(host, content, "Jadwal Hari Ini",
                scheduleCount == 0
                        ? "Tidak ada jadwal mengajar hari ini."
                        : (todayMissing > 0
                        ? todayMissing + " jadwal belum diisi jurnal — ketuk kartu untuk mengisi."
                        : "Semua jadwal sudah diisi jurnal."));
        if (todaySchedule != null) {
            for (int i = 0; i < todaySchedule.length(); i++) {
                final JSONObject row = Common.obj(todaySchedule, i);
                if (row == null) continue;
                final String scheduleId = Ui.str(row, "scheduleId");
                boolean isFilled = row.optBoolean("hasJournal", false);
                String teacher = Ui.str(row, "teacherName");
                String subtitle = "Jam ke-" + Ui.intVal(row, "jamKe", 0)
                        + " · " + Ui.str(row, "jamMulai") + "–" + Ui.str(row, "jamSelesai")
                        + " · " + Ui.str(row, "classroom")
                        + (api.isAdmin() && teacher.length() > 0 ? " · " + teacher : "");
                TextView status = Ui.badge(host, isFilled ? "Sudah diisi" : "Belum diisi",
                        isFilled ? Ui.SUCCESS_BG : Ui.WARNING_BG,
                        isFilled ? Ui.SUCCESS : Ui.WARNING);
                LinearLayout card = Common.listCard(host, R.drawable.ic_journal,
                        Ui.str(row, "mapel"), subtitle, status,
                        new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                host.push(new JournalFormScreen(host, scheduleId, Common.today()));
                            }
                        });
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(6);
                content.addView(card, lp);
            }
        }

        // ===== Ringkasan =====
        int total = Ui.intVal(stats, "totalJournals", 0);
        int assessed = Ui.intVal(stats, "assessedJournals", 0);
        int todayCount = Ui.intVal(stats, "todayJournals", 0);
        int monthCount = Ui.intVal(stats, "monthJournals", 0);
        int without = Math.max(0, total - assessed);
        double pctAssessed = total > 0 ? (assessed * 100.0 / total) : Double.NaN;
        double pctWithout = total > 0 ? (without * 100.0 / total) : Double.NaN;

        String[] labels;
        String[] values;
        String[] hints;
        int[] icons;
        if (api.isAdmin()) {
            labels = new String[]{"Guru aktif", "Jurnal bulan ini", "Total jurnal", "Dengan penilaian", "Tanpa penilaian"};
            values = new String[]{
                    String.valueOf(Ui.intVal(stats, "teachers", 0)),
                    String.valueOf(monthCount),
                    String.valueOf(total),
                    String.valueOf(assessed),
                    String.valueOf(without)
            };
            hints = new String[]{"Akun guru aktif", "Bulan berjalan", "Seluruh jurnal tercatat",
                    total > 0 ? Common.pct(pctAssessed) + " dari total" : "Belum ada jurnal",
                    total > 0 ? Common.pct(pctWithout) + " dari total" : "Belum ada jurnal"};
            icons = new int[]{R.drawable.ic_teachers, R.drawable.ic_journal, R.drawable.ic_journal,
                    R.drawable.ic_assessment, R.drawable.ic_assessment};
        } else {
            labels = new String[]{"Jurnal hari ini", "Jurnal bulan ini", "Total jurnal", "Dengan penilaian", "Tanpa penilaian"};
            values = new String[]{String.valueOf(todayCount), String.valueOf(monthCount), String.valueOf(total),
                    String.valueOf(assessed), String.valueOf(without)};
            hints = new String[]{"Diisi hari ini", "Bulan berjalan", "Seluruh jurnal tercatat",
                    total > 0 ? Common.pct(pctAssessed) + " dari total" : "Belum ada jurnal",
                    total > 0 ? Common.pct(pctWithout) + " dari total" : "Belum ada jurnal"};
            icons = new int[]{R.drawable.ic_journal, R.drawable.ic_journal, R.drawable.ic_journal,
                    R.drawable.ic_assessment, R.drawable.ic_assessment};
        }
        Common.addSectionHeader(host, content, "Ringkasan",
                api.isAdmin() ? "Statistik jurnal dan akun guru." : "Aktivitas jurnal mengajar Anda.");
        Common.addStats(host, content, labels, values, hints, icons);

        // ===== Menu grid =====
        Common.addSectionHeader(host, content, "Menu", "Pilih modul untuk membuka data dan transaksi.");
        String[] modulesAdmin = {"Kehadiran", "Jadwal", "Jurnal", "Penilaian", "Siswa", "Kelas",
                "Laporan", "Semua Fitur"};
        String[] modulesGuru = {"Kehadiran", "Jadwal", "Jurnal", "Penilaian", "Siswa"};
        String[] modules = api.isAdmin() ? modulesAdmin : modulesGuru;
        LinearLayout menuCard = Ui.card(host);
        for (int r = 0; r < modules.length; r += 4) {
            LinearLayout row = Ui.row(host);
            row.setGravity(Gravity.TOP);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (r > 0) lp.topMargin = dp(4);
            for (int c = 0; c < 4; c++) {
                int idx = r + c;
                if (idx >= modules.length) {
                    row.addView(new View(host),
                            new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    continue;
                }
                final String label = modules[idx];
                final String target = "Jurnal".equals(label) ? "Jurnal Harian" : label;
                LinearLayout item = Common.menuGridItem(host, label, Common.moduleIcon(label),
                        new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                if ("Semua Fitur".equals(label)) {
                                    host.openMenu();
                                } else {
                                    host.openModule(target);
                                }
                            }
                        });
                row.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            menuCard.addView(row, lp);
        }
        LinearLayout.LayoutParams menuLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        menuLp.topMargin = dp(8);
        content.addView(menuCard, menuLp);

        // ===== Jurnal terbaru =====
        Common.addSectionHeader(host, content, "Jurnal Terbaru", "6 jurnal terakhir · urut tanggal terbaru.");
        JSONArray recent = Common.arr(body, "recent");
        if (recent.length() == 0) {
            content.addView(emptyView("Belum ada jurnal. Buka menu Jurnal Harian untuk mulai mencatat."));
        } else {
            for (int i = 0; i < recent.length(); i++) {
                JSONObject row = Common.obj(recent, i);
                if (row == null) continue;
                LinearLayout card = Ui.card(host);
                card.setPadding(dp(10), dp(10), dp(10), dp(10));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(6);

                LinearLayout main = Ui.row(host);
                main.setGravity(Gravity.TOP);
                LinearLayout icon = Ui.iconBox(host, R.drawable.ic_journal, 30, 16, Ui.TILE_PETROL, Ui.PETROL);
                LinearLayout.LayoutParams jilp = new LinearLayout.LayoutParams(dp(30), dp(30));
                jilp.rightMargin = dp(8);
                main.addView(icon, jilp);

                LinearLayout col = Ui.column(host, 0);
                LinearLayout head = Ui.row(host);
                head.addView(Ui.text(host, Ui.str(row, "mapel"), 14, Ui.TEXT, true));
                TextView chip = Common.chip(host, Ui.str(row, "classroom"));
                LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                cp.leftMargin = dp(6);
                head.addView(chip, cp);
                col.addView(head);

                TextView meta = Ui.text(host, Ui.longDate(Ui.str(row, "date")) + " · Jam ke-"
                        + Ui.intVal(row, "jamKe", 0)
                        + (api.isAdmin() && Ui.str(row, "teacherName").length() > 0
                        ? " · " + Ui.str(row, "teacherName") : ""), 12, Ui.MUTED, false);
                LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                mlp.topMargin = dp(2);
                col.addView(meta, mlp);

                TextView materi = Ui.text(host, Ui.str(row, "materi"), 13, Ui.TEXT, false);
                materi.setMaxLines(3);
                LinearLayout.LayoutParams mplp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                mplp.topMargin = dp(3);
                col.addView(materi, mplp);

                LinearLayout tags = Ui.row(host);
                tags.addView(row.optBoolean("hasAssessment", false)
                        ? Ui.badge(host, "Ada penilaian", Ui.TABLE_HEADER, Ui.PETROL)
                        : Ui.badge(host, "Tanpa penilaian", Ui.MUTED_BG, Ui.MUTED));
                if (row.optBoolean("hasAssessment", false)) {
                    String an = Ui.str(row, "assessmentName");
                    if (an.length() == 0) an = "Penilaian";
                    if (!row.isNull("assessmentWeight")) {
                        an += " (" + Ui.numField(row, "assessmentWeight") + "%)";
                    }
                    LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
                            0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                    tp.leftMargin = dp(6);
                    TextView anView = Ui.text(host, an, 12, Ui.MUTED, false);
                    anView.setMaxLines(2);
                    anView.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    tags.addView(anView, tp);
                }
                LinearLayout.LayoutParams tagLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                tagLp.topMargin = dp(5);
                col.addView(tags, tagLp);
                main.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                card.addView(main);
                content.addView(card, lp);
            }
        }

        LinearLayout refreshRow = Ui.row(host);
        refreshRow.setGravity(Gravity.END);
        LinearLayout.LayoutParams rrp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rrp.topMargin = dp(6);
        refreshRow.addView(Ui.smallButton(host, "Muat ulang", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                load();
            }
        }));
        content.addView(refreshRow, rrp);
    }

    private TextView sectionLbl(String s) {
        TextView t = Ui.text(host, s, 10, Ui.PETROL, true);
        t.setLetterSpacing(0.16f);
        return t;
    }

    private TextView rightLbl(String s) {
        TextView t = sectionLbl(s);
        t.setGravity(Gravity.END);
        return t;
    }

    private static String initialsOf(String name) {
        if (name == null || name.trim().length() == 0) return "-";
        String[] parts = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        if (parts.length >= 2) {
            sb.append(parts[0].charAt(0)).append(parts[parts.length - 1].charAt(0));
        } else if (parts[0].length() > 0) {
            sb.append(parts[0].charAt(0));
        }
        return sb.toString().toUpperCase();
    }
}
