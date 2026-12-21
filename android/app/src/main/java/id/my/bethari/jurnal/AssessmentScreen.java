package id.my.bethari.jurnal;

import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class AssessmentScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject options;
    private String tab = "daftar";
    private Ui.DateView fromField;
    private Ui.DateView toField;
    private Spinner classSpinner;
    private Spinner mapelSpinner;
    private List<String> classIds = new ArrayList<String>();
    private List<String> mapelIds = new ArrayList<String>();
    private String from = Common.monthStart();
    private String to = Common.today();
    private String classroomId = "";
    private String mapelId = "";
    private int page = 1;

    public AssessmentScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Penilaian";
    }

    @Override
    public View createView() {
        LinearLayout page = Ui.column(host, 16);
        page.setBackgroundColor(Ui.PAGE_BG);
        content = Ui.column(host, 0);
        page.addView(content);
        scroll = Ui.scroll(host, page);
        loadOptions();
        return scroll;
    }

    private void loadOptions() {
        host.showLoading("Memuat penilaian...");
        api.options(true, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                options = body;
                loadData();
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                showError(message);
            }
        });
    }

    private void loadData() {
        String base = "?from=" + from + "&to=" + to
                + (api.isAdmin() && classroomId.length() > 0 ? "&classroomId=" + classroomId : "")
                + (api.isAdmin() && mapelId.length() > 0 ? "&mapelId=" + mapelId : "");
        String path = "rekap".equals(tab)
                ? "/assessments/rekap" + base
                : "/assessments" + base + "&page=" + page + "&pageSize=10";
        api.get(path, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                render(body);
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                showError(message);
            }
        });
    }

    private void showError(final String message) {
        content.removeAllViews();
        content.addView(errorView(message, new Runnable() {
            @Override
            public void run() {
                loadOptions();
            }
        }));
    }

    private void render(final JSONObject body) {
        content.removeAllViews();
        if (options == null) options = new JSONObject();

        LinearLayout filter = Ui.card(host);
        LinearLayout tabs = Ui.row(host);
        tabs.addView(Ui.button(host, "Daftar Nilai", "daftar".equals(tab), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                tab = "daftar";
                page = 1;
                host.showLoading("Memuat penilaian...");
                loadData();
            }
        }), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.leftMargin = dp(8);
        tabs.addView(Ui.button(host, "Rekap Nilai", "rekap".equals(tab), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                tab = "rekap";
                page = 1;
                host.showLoading("Memuat rekap nilai...");
                loadData();
            }
        }), tlp);
        filter.addView(tabs);

        fromField = Ui.dateField(host, from, new Ui.DateCb() {
            @Override
            public void onDate(String ymd) {
                from = ymd;
            }
        });
        toField = Ui.dateField(host, to, new Ui.DateCb() {
            @Override
            public void onDate(String ymd) {
                to = ymd;
            }
        });
        LinearLayout dateRow = Ui.row(host);
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        flp.rightMargin = dp(8);
        dateRow.addView(Ui.fieldGroup(host, "Dari", fromField), flp);
        dateRow.addView(Ui.fieldGroup(host, "Sampai", toField), new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams drp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        drp.topMargin = dp(10);
        filter.addView(dateRow, drp);

        if (api.isAdmin()) {
            JSONArray classes = Common.arr(options, "classes");
            JSONArray subjects = Common.arr(options, "subjects");
            classSpinner = Ui.spinner(host);
            List<String> labels = new ArrayList<String>();
            classIds = new ArrayList<String>();
            labels.add("Semua kelas");
            classIds.add("");
            for (int i = 0; i < classes.length(); i++) {
                JSONObject c = Common.obj(classes, i);
                if (c == null) continue;
                labels.add(Ui.str(c, "classroom"));
                classIds.add(Ui.str(c, "id"));
            }
            Common.setupSpinner(classSpinner, labels, classIds, classroomId);
            Common.wrapSpinner(host, filter, "Kelas", classSpinner);

            mapelSpinner = Ui.spinner(host);
            List<String> mLabels = new ArrayList<String>();
            mapelIds = new ArrayList<String>();
            mLabels.add("Semua mapel");
            mapelIds.add("");
            for (int i = 0; i < subjects.length(); i++) {
                JSONObject s = Common.obj(subjects, i);
                if (s == null) continue;
                mLabels.add(Ui.str(s, "mapel"));
                mapelIds.add(Ui.str(s, "id"));
            }
            Common.setupSpinner(mapelSpinner, mLabels, mapelIds, mapelId);
            Common.wrapSpinner(host, filter, "Mata pelajaran", mapelSpinner);
        }

        LinearLayout actions = Ui.row(host);
        actions.addView(Ui.button(host, "Terapkan", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (classSpinner != null) classroomId = Common.selectedId(classSpinner, classIds);
                if (mapelSpinner != null) mapelId = Common.selectedId(mapelSpinner, mapelIds);
                page = 1;
                host.showLoading("Memuat data...");
                loadData();
            }
        }));
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ap.topMargin = dp(8);
        filter.addView(actions, ap);
        content.addView(filter);

        if ("rekap".equals(tab)) renderRekap(body);
        else renderDaftar(body);
    }

    private void renderDaftar(JSONObject body) {
        JSONObject stats = body.optJSONObject("stats");
        if (stats == null) stats = new JSONObject();
        int total = Ui.intVal(stats, "total", 0);
        int scored = Ui.intVal(stats, "studentsScored", 0);
        Common.addStats(host, content,
                new String[]{"Total penilaian", "Siswa dinilai", "Rata-rata keseluruhan", "Nilai tertinggi", "Nilai terendah"},
                new String[]{
                        String.valueOf(total),
                        String.valueOf(scored),
                        stats.has("averageScore") && !stats.isNull("averageScore")
                                ? Ui.num(Ui.doubleVal(stats, "averageScore", Double.NaN)) : "-",
                        stats.has("highestScore") && !stats.isNull("highestScore")
                                ? Ui.num(Ui.doubleVal(stats, "highestScore", Double.NaN)) : "-",
                        stats.has("lowestScore") && !stats.isNull("lowestScore")
                                ? Ui.num(Ui.doubleVal(stats, "lowestScore", Double.NaN)) : "-"},
                new String[]{"Periode terpilih", total + " penilaian",
                        scored > 0 ? "Dari " + scored + " nilai" : "Belum ada nilai",
                        "Nilai maksimum", "Nilai minimum"},
                new int[]{R.drawable.ic_assessment, R.drawable.ic_assessment, R.drawable.ic_reports,
                        R.drawable.ic_reports, R.drawable.ic_reports});

        Common.addSectionHeader(host, content, "Daftar Penilaian", "Total " + total
                + " penilaian · periode " + from + " s.d. " + to);
        JSONArray items = Common.arr(body, "items");
        if (items.length() == 0) {
            content.addView(emptyView("Belum ada penilaian. Penilaian muncul setelah jurnal diisi dengan pilihan Ada penilaian."));
        } else {
            for (int i = 0; i < items.length(); i++) {
                final JSONObject row = Common.obj(items, i);
                if (row == null) continue;
                LinearLayout card = Ui.card(host);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(10);
                LinearLayout head = Ui.row(host);
                head.addView(Ui.text(host, Ui.str(row, "mapel"), 15, Ui.TEXT, true));
                TextView chip = Common.chip(host, Ui.str(row, "classroom"));
                LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                cp.leftMargin = dp(8);
                head.addView(chip, cp);
                card.addView(head);
                LinearLayout tags = Ui.row(host);
                tags.setPadding(0, dp(6), 0, dp(2));
                tags.addView(Ui.badge(host, Ui.str(row, "weightName") + " (" + Ui.numField(row, "weight") + "%)",
                        Ui.TABLE_HEADER, Ui.PETROL));
                card.addView(tags);
                card.addView(Ui.text(host, Ui.longDate(Ui.str(row, "date")) + " · " + Ui.str(row, "hari")
                        + " · Jam ke-" + Ui.intVal(row, "jamKe", 0) + " · " + Ui.str(row, "jamMulai")
                        + "–" + Ui.str(row, "jamSelesai")
                        + (api.isAdmin() && Ui.str(row, "teacherName").length() > 0
                        ? " · " + Ui.str(row, "teacherName") : ""), 12, Ui.MUTED, false));
                TextView materi = Ui.text(host, Ui.str(row, "materi"), 13, Ui.TEXT, false);
                materi.setMaxLines(3);
                materi.setPadding(0, dp(4), 0, dp(4));
                card.addView(materi);
                card.addView(Ui.text(host, Ui.intVal(row, "jumlah", 0) + " siswa dinilai · tertinggi "
                        + Ui.numField(row, "tertinggi") + " · terendah " + Ui.numField(row, "terendah"), 12, Ui.MUTED, false));
                card.addView(Ui.text(host, "Rata-rata " + Ui.numField(row, "rata"), 14, Ui.TEXT, true));
                LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                bp.topMargin = dp(8);
                card.addView(Ui.smallButton(host, "Isi Nilai", new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        host.push(new AssessmentEntryScreen(host, Ui.str(row, "id")));
                    }
                }), bp);
                content.addView(card, lp);
            }
        }
        Common.addPager(host, content, Ui.intVal(body, "page", 1), Ui.intVal(body, "totalPages", 1),
                new Common.PagerCb() {
                    @Override
                    public void go(int p) {
                        page = p;
                        host.showLoading("Memuat penilaian...");
                        loadData();
                    }
                });
    }

    private void renderRekap(JSONObject body) {
        Common.addSectionHeader(host, content, "Rekap Nilai per Kelas", "Periode " + from + " s.d. " + to);
        JSONArray sections = Common.arr(body, "sections");
        if (sections.length() == 0) {
            content.addView(emptyView("Belum ada nilai untuk direkap pada periode ini."));
            return;
        }
        for (int i = 0; i < sections.length(); i++) {
            JSONObject sec = Common.obj(sections, i);
            if (sec == null) continue;
            JSONArray columns = Common.arr(sec, "columns");
            JSONArray rows = Common.arr(sec, "rows");
            LinearLayout card = Ui.card(host);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            card.addView(Ui.text(host, "Kelas " + Ui.str(sec, "classroom"), 15, Ui.TEXT, true));
            card.addView(Ui.text(host, rows.length() + " siswa · " + columns.length() + " penilaian",
                    12, Ui.MUTED, false));
            LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tp.topMargin = dp(8);
            card.addView(Ui.rekapTable(host, columns, rows), tp);
            content.addView(card, lp);
        }
    }
}
