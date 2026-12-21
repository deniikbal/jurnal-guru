package id.my.bethari.jurnal;

import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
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
        String path;
        if ("nama".equals(tab)) {
            path = "/assessment-names" + (mapelId.length() > 0 ? "?mapelId=" + mapelId : "");
        } else if ("rekap".equals(tab)) {
            path = "/assessments/rekap" + base;
        } else {
            path = "/assessments" + base + "&page=" + page + "&pageSize=10";
        }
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
        tabs.addView(Ui.tabButton(host, "Daftar Nilai", "daftar".equals(tab), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                tab = "daftar";
                page = 1;
                host.showLoading("Memuat penilaian...");
                loadData();
            }
        }), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.leftMargin = dp(6);
        tabs.addView(Ui.tabButton(host, "Rekap Nilai", "rekap".equals(tab), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                tab = "rekap";
                page = 1;
                host.showLoading("Memuat rekap nilai...");
                loadData();
            }
        }), tlp);
        if (api.isAdmin()) {
            LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            nlp.leftMargin = dp(6);
            tabs.addView(Ui.tabButton(host, "Nama Penilaian", "nama".equals(tab), new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    tab = "nama";
                    page = 1;
                    host.showLoading("Memuat nama penilaian...");
                    loadData();
                }
            }), nlp);
        }
        filter.addView(tabs);

        if ("nama".equals(tab)) {
            if (api.isAdmin()) {
                JSONArray subjects = Common.arr(options, "subjects");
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
                    if (mapelSpinner != null) mapelId = Common.selectedId(mapelSpinner, mapelIds);
                    page = 1;
                    host.showLoading("Memuat nama penilaian...");
                    loadData();
                }
            }));
            LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            ap.topMargin = dp(8);
            filter.addView(actions, ap);
            content.addView(filter);
            renderNames(body);
            return;
        }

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

    private void renderNames(JSONObject body) {
        final JSONArray items = Common.arr(body, "items");
        final JSONArray weights = Common.arr(body, "weights");
        Common.addSectionHeader(host, content, "Nama Penilaian",
                "Buat nama penilaian, hubungkan ke bobot nilai, lalu pilih saat mengisi jurnal.");
        LinearLayout addRow = Ui.row(host);
        addRow.setGravity(android.view.Gravity.CENTER_VERTICAL);
        addRow.addView(Ui.muted(host, "Total " + items.length() + " nama penilaian"),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        addRow.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openNameForm(null, weights);
            }
        }));
        LinearLayout.LayoutParams arlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        arlp.topMargin = dp(10);
        content.addView(addRow, arlp);

        if (items.length() == 0) {
            LinearLayout.LayoutParams elp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            elp.topMargin = dp(10);
            content.addView(emptyView("Belum ada nama penilaian. Klik Tambah untuk membuat nama penilaian seperti Quiz 1."), elp);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            final JSONObject row = Common.obj(items, i);
            if (row == null) continue;
            final int used = Ui.intVal(row, "used", 0);
            LinearLayout card = Ui.card(host);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            card.addView(Ui.text(host, Ui.str(row, "mapel"), 14, Ui.TEXT, true));
            LinearLayout tags = Ui.row(host);
            tags.setGravity(android.view.Gravity.CENTER_VERTICAL);
            LinearLayout.LayoutParams tgp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tgp.topMargin = dp(6);
            tags.addView(Ui.badge(host, Ui.str(row, "name"), Ui.TABLE_HEADER, Ui.PETROL));
            LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            wlp.leftMargin = dp(6);
            tags.addView(Ui.badge(host, Ui.str(row, "weightName") + " (" + Ui.numField(row, "weight") + "%)",
                    Ui.MUTED_BG, Ui.MUTED), wlp);
            card.addView(tags, tgp);
            LinearLayout.LayoutParams ulp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            ulp.topMargin = dp(6);
            card.addView(Ui.text(host, used > 0 ? "Dipakai di " + used + " jurnal" : "Belum dipakai di jurnal",
                    12, Ui.MUTED, false), ulp);
            LinearLayout actions = Ui.row(host);
            LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            alp.topMargin = dp(8);
            actions.addView(Ui.smallButton(host, "Edit", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openNameForm(row, weights);
                }
            }));
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dlp.leftMargin = dp(8);
            android.widget.Button del = Ui.dangerButton(host, "Hapus", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    confirmDeleteName(row);
                }
            });
            if (used > 0) {
                del.setEnabled(false);
                del.setAlpha(0.45f);
            }
            actions.addView(del, dlp);
            card.addView(actions, alp);
            content.addView(card, lp);
        }
    }

    private void confirmDeleteName(final JSONObject row) {
        Ui.confirm(host, "Hapus Nama Penilaian?", "Hapus " + Ui.str(row, "name") + " (" + Ui.str(row, "weightName")
                + " " + Ui.numField(row, "weight") + "%) untuk mapel " + Ui.str(row, "mapel") + "?", "Hapus", new Runnable() {
            @Override
            public void run() {
                host.showLoading("Menghapus nama penilaian...");
                api.delete("/assessment-names/" + Ui.str(row, "id"), new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        host.toast("Nama penilaian dihapus.");
                        loadData();
                    }

                    @Override
                    public void fail(String message) {
                        host.hideLoading();
                        Ui.alert(host, "Gagal", message);
                    }
                });
            }
        });
    }

    private void openNameForm(final JSONObject editing, JSONArray weights) {
        if (weights == null || weights.length() == 0) {
            host.toast("Belum ada bobot nilai. Tambahkan dulu di menu Bobot Nilai.");
            return;
        }
        final LinearLayout form = Ui.column(host, 0);
        final Spinner weightSp = Ui.spinner(host);
        final List<String> labels = new ArrayList<String>();
        final List<String> ids = new ArrayList<String>();
        for (int i = 0; i < weights.length(); i++) {
            JSONObject w = Common.obj(weights, i);
            if (w == null) continue;
            labels.add(Ui.str(w, "mapel") + " · " + Ui.str(w, "name") + " (" + Ui.numField(w, "weight") + "%)");
            ids.add(Ui.str(w, "id"));
        }
        Common.setupSpinner(weightSp, labels, ids, editing != null ? Ui.str(editing, "gradeWeightId") : "");
        boolean lockedWeight = editing != null && Ui.intVal(editing, "used", 0) > 0;
        if (lockedWeight) weightSp.setEnabled(false);
        Common.wrapSpinner(host, form, "Bobot Nilai", weightSp);
        if (lockedWeight) {
            LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            wlp.bottomMargin = dp(10);
            TextView warn = Ui.text(host, "Penilaian ini sudah dipakai di jurnal. Bobot nilainya tidak bisa dipindah; ubah nama saja.",
                    12, Ui.MUTED, false);
            warn.setLineSpacing(0, 1.16f);
            form.addView(warn, wlp);
        }
        final EditText name = Ui.textInput(host, "Contoh: Quiz 1");
        if (editing != null) name.setText(Ui.str(editing, "name"));
        Common.wrapField(host, form, "Nama Penilaian", name);
        Ui.formDialog(host, editing == null ? "Tambah Nama Penilaian" : "Edit Nama Penilaian", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String nameVal = name.getText().toString().trim();
                if (nameVal.length() < 2) {
                    host.toast("Nama penilaian minimal 2 karakter.");
                    return false;
                }
                if (nameVal.length() > 80) {
                    host.toast("Nama penilaian maksimal 80 karakter.");
                    return false;
                }
                String weightId = Common.selectedId(weightSp, ids);
                if (weightId.length() == 0) {
                    host.toast("Pilih bobot nilai.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("name", nameVal);
                    body.put("gradeWeightId", weightId);
                    host.showLoading("Menyimpan nama penilaian...");
                    Api.Cb cb = new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Nama penilaian disimpan.");
                            loadData();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    };
                    if (editing == null) api.post("/assessment-names", body, cb);
                    else api.put("/assessment-names/" + Ui.str(editing, "id"), body, cb);
                } catch (Exception e) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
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
                tags.setGravity(android.view.Gravity.CENTER_VERTICAL);
                String label = Ui.str(row, "assessmentName");
                String weightLabel = Ui.str(row, "weightName") + " (" + Ui.numField(row, "weight") + "%)";
                tags.addView(Ui.badge(host, label.length() > 0 ? label : weightLabel, Ui.TABLE_HEADER, Ui.PETROL));
                if (label.length() > 0) {
                    LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    wlp.leftMargin = dp(6);
                    tags.addView(Ui.badge(host, weightLabel, Ui.MUTED_BG, Ui.MUTED), wlp);
                }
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
