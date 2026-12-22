package id.my.bethari.jurnal;

import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

public class DashboardScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;

    public DashboardScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Dashboard";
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

    private void render(JSONObject body) {
        JSONObject stats = body.optJSONObject("stats");
        if (stats == null) stats = new JSONObject();

        // Kartu sapaan
        LinearLayout hero = new LinearLayout(host);
        hero.setOrientation(LinearLayout.HORIZONTAL);
        hero.setGravity(Gravity.CENTER_VERTICAL);
        hero.setBackground(Ui.round(host, Ui.PETROL, 0, 12));
        int hp = dp(14);
        hero.setPadding(hp, hp, hp, hp);
        hero.setElevation(dp(1));

        LinearLayout heroCol = Ui.column(host, 0);
        heroCol.addView(Ui.text(host, "Selamat datang,", 11.5f, 0xD9FFFFFF, false));
        TextView nameView = Ui.text(host, api.userName(), 18, Ui.WHITE, true);
        nameView.setTypeface(Ui.fontBold(host));
        nameView.setLineSpacing(0, 1.1f);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(2);
        heroCol.addView(nameView, nlp);
        TextView roleView = Ui.badge(host, api.isAdmin() ? "Administrator" : "Guru", Ui.TILE_AMBER, Ui.WARNING);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.topMargin = dp(5);
        heroCol.addView(roleView, rlp);

        JSONObject nextSchedule = body.optJSONObject("nextSchedule");
        TextView scheduleView = Ui.text(host,
                nextSchedule != null
                        ? "Jadwal berikutnya: " + Ui.str(nextSchedule, "mapel") + " · " + Ui.str(nextSchedule, "classroom")
                        + " · Jam ke-" + Ui.intVal(nextSchedule, "jamKe", 0)
                        + " · " + Ui.str(nextSchedule, "jamMulai") + "–" + Ui.str(nextSchedule, "jamSelesai")
                        : "Belum ada jadwal hari ini.",
                11.5f, 0xD9FFFFFF, false);
        scheduleView.setMaxLines(2);
        scheduleView.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.topMargin = dp(5);
        heroCol.addView(scheduleView, slp);

        hero.addView(heroCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        LinearLayout heroIcon = Ui.iconBox(host, R.drawable.ic_dashboard, 40, 21, 0x26FFFFFF, Ui.WHITE);
        LinearLayout.LayoutParams hilp = new LinearLayout.LayoutParams(dp(40), dp(40));
        hilp.leftMargin = dp(10);
        hero.addView(heroIcon, hilp);
        content.addView(hero);

        LinearLayout heroActions = Ui.row(host);
        heroActions.setGravity(Gravity.END);
        heroActions.addView(Ui.smallButton(host, "Isi jurnal", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                host.openModule("Jurnal Harian");
            }
        }));
        LinearLayout.LayoutParams klp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        klp.leftMargin = dp(6);
        heroActions.addView(Ui.smallButton(host, "Isi kehadiran", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                host.openModule("Kehadiran");
            }
        }), klp);
        LinearLayout.LayoutParams halp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        halp.topMargin = dp(6);
        content.addView(heroActions, halp);

        // Jadwal hari ini: status pengisian jurnal + aksi cepat.
        JSONArray todaySchedule = body.optJSONArray("todaySchedule");
        int todayMissing = Ui.intVal(body, "todayMissing", 0);
        Common.addSectionHeader(host, content, "Jadwal Hari Ini",
                todaySchedule == null || todaySchedule.length() == 0
                        ? "Tidak ada jadwal mengajar hari ini."
                        : (todayMissing > 0
                                ? todayMissing + " jadwal belum diisi jurnal — ketuk kartu untuk mengisi."
                                : "Semua jadwal sudah diisi jurnal. Kerja bagus!"));
        if (todaySchedule != null) {
            for (int i = 0; i < todaySchedule.length(); i++) {
                final JSONObject row = Common.obj(todaySchedule, i);
                if (row == null) continue;
                final String scheduleId = Ui.str(row, "scheduleId");
                boolean filled = row.optBoolean("hasJournal", false);
                String teacher = Ui.str(row, "teacherName");
                String subtitle = "Jam ke-" + Ui.intVal(row, "jamKe", 0)
                        + " · " + Ui.str(row, "jamMulai") + "–" + Ui.str(row, "jamSelesai")
                        + " · " + Ui.str(row, "classroom")
                        + (api.isAdmin() && teacher.length() > 0 ? " · " + teacher : "");
                TextView status = Ui.badge(host, filled ? "Sudah diisi" : "Belum diisi",
                        filled ? Ui.SUCCESS_BG : Ui.WARNING_BG,
                        filled ? Ui.SUCCESS : Ui.WARNING);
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
                LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(dp(30), dp(30));
                ilp.rightMargin = dp(8);
                main.addView(icon, ilp);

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
    }
}
