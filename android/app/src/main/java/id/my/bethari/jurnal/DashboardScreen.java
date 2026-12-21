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
        LinearLayout page = Ui.column(host, 16);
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
        hero.setBackground(Ui.round(host, Ui.PETROL, 0, 14));
        int hp = dp(20);
        hero.setPadding(hp, hp, hp, hp);
        hero.setElevation(dp(1));

        LinearLayout heroCol = Ui.column(host, 0);
        heroCol.addView(Ui.text(host, "Selamat datang,", 12.5f, 0xD9FFFFFF, false));
        TextView nameView = Ui.text(host, api.userName(), 20, Ui.WHITE, true);
        nameView.setTypeface(Ui.fontBold(host));
        nameView.setLineSpacing(0, 1.1f);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(2);
        heroCol.addView(nameView, nlp);
        TextView roleView = Ui.badge(host, api.isAdmin() ? "Administrator" : "Guru", Ui.TILE_AMBER, Ui.WARNING);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.topMargin = dp(8);
        heroCol.addView(roleView, rlp);
        hero.addView(heroCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        LinearLayout heroIcon = Ui.iconBox(host, R.drawable.ic_dashboard, 48, 26, 0x26FFFFFF, Ui.WHITE);
        LinearLayout.LayoutParams hilp = new LinearLayout.LayoutParams(dp(48), dp(48));
        hilp.leftMargin = dp(12);
        hero.addView(heroIcon, hilp);
        content.addView(hero);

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
        rrp.topMargin = dp(10);
        refreshRow.addView(Ui.smallButton(host, "Muat ulang", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                load();
            }
        }));
        content.addView(refreshRow, rrp);

        Common.addSectionHeader(host, content, "Menu", "Pilih modul untuk membuka data dan transaksi.");
        String[] modulesAdmin = {"Jadwal", "Kehadiran", "Jurnal Harian", "Penilaian", "Siswa", "Kelas",
                "Mapel", "Bobot Nilai", "Guru", "Laporan"};
        String[] modulesGuru = {"Jadwal", "Kehadiran", "Jurnal Harian", "Penilaian"};
        String[] modules = api.isAdmin() ? modulesAdmin : modulesGuru;
        for (int i = 0; i < modules.length; i += 2) {
            LinearLayout row = Ui.row(host);
            row.setGravity(Gravity.TOP);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            final String m1 = modules[i];
            LinearLayout c1 = Common.menuCard(host, m1, Common.moduleDesc(m1), Common.moduleIcon(m1),
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            host.openModule(m1);
                        }
                    });
            LinearLayout.LayoutParams p1 = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            p1.rightMargin = dp(8);
            row.addView(c1, p1);
            if (i + 1 < modules.length) {
                final String m2 = modules[i + 1];
                LinearLayout c2 = Common.menuCard(host, m2, Common.moduleDesc(m2), Common.moduleIcon(m2),
                        new View.OnClickListener() {
                            @Override
                            public void onClick(View v) {
                                host.openModule(m2);
                            }
                        });
                row.addView(c2, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            content.addView(row, lp);
        }

        Common.addSectionHeader(host, content, "Jurnal Terbaru", "6 jurnal terakhir · urut tanggal terbaru.");
        JSONArray recent = Common.arr(body, "recent");
        if (recent.length() == 0) {
            content.addView(emptyView("Belum ada jurnal. Buka menu Jurnal Harian untuk mulai mencatat."));
        } else {
            for (int i = 0; i < recent.length(); i++) {
                JSONObject row = Common.obj(recent, i);
                if (row == null) continue;
                LinearLayout card = Ui.card(host);
                card.setPadding(dp(12), dp(12), dp(12), dp(12));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(8);

                LinearLayout main = Ui.row(host);
                main.setGravity(Gravity.TOP);
                LinearLayout icon = Ui.iconBox(host, R.drawable.ic_journal, 36, 18, Ui.TILE_PETROL, Ui.PETROL);
                LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(dp(36), dp(36));
                ilp.rightMargin = dp(10);
                main.addView(icon, ilp);

                LinearLayout col = Ui.column(host, 0);
                LinearLayout head = Ui.row(host);
                head.addView(Ui.text(host, Ui.str(row, "mapel"), 14, Ui.TEXT, true));
                TextView chip = Common.chip(host, Ui.str(row, "classroom"));
                LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                cp.leftMargin = dp(8);
                head.addView(chip, cp);
                col.addView(head);

                TextView meta = Ui.text(host, Ui.longDate(Ui.str(row, "date")) + " · Jam ke-"
                        + Ui.intVal(row, "jamKe", 0)
                        + (api.isAdmin() && Ui.str(row, "teacherName").length() > 0
                        ? " · " + Ui.str(row, "teacherName") : ""), 12, Ui.MUTED, false);
                LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                mlp.topMargin = dp(3);
                col.addView(meta, mlp);

                TextView materi = Ui.text(host, Ui.str(row, "materi"), 13, Ui.TEXT, false);
                materi.setMaxLines(3);
                LinearLayout.LayoutParams mplp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                mplp.topMargin = dp(6);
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
                    tp.leftMargin = dp(8);
                    TextView anView = Ui.text(host, an, 12, Ui.MUTED, false);
                    anView.setMaxLines(2);
                    anView.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    tags.addView(anView, tp);
                }
                LinearLayout.LayoutParams tagLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                tagLp.topMargin = dp(8);
                col.addView(tags, tagLp);
                main.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                card.addView(main);
                content.addView(card, lp);
            }
        }
    }
}
