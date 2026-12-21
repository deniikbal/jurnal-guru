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

public class JournalScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject options;
    private JSONArray schedules = new JSONArray();
    private Ui.DateView fromField;
    private Ui.DateView toField;
    private Spinner classSpinner;
    private List<String> classIds = new ArrayList<String>();
    private String from = Common.today();
    private String to = Common.today();
    private boolean filterOpen = false;
    private String classroomId = "";
    private int page = 1;
    private boolean loadingData = false;

    public JournalScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Jurnal Harian";
    }

    @Override
    public View createView() {
        LinearLayout page = Ui.column(host, 12);
        page.setBackgroundColor(Ui.PAGE_BG);
        content = Ui.column(host, 0);
        page.addView(content);
        scroll = Ui.scroll(host, page);
        loadAll();
        return scroll;
    }

    private void loadAll() {
        host.showLoading("Memuat jurnal...");
        api.options(true, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                options = body;
                api.get("/schedules", new Api.Cb() {
                    @Override
                    public void ok(JSONObject schedBody) {
                        schedules = Common.arr(schedBody, "items");
                        loadData();
                    }

                    @Override
                    public void fail(String message) {
                        host.hideLoading();
                        showError(message);
                    }
                });
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                showError(message);
            }
        });
    }

    private void loadData() {
        loadingData = true;
        String q = "?from=" + from + "&to=" + to + "&page=" + page + "&pageSize=10"
                + (classroomId.length() > 0 ? "&classroomId=" + classroomId : "");
        api.get("/journals" + q, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                loadingData = false;
                host.hideLoading();
                render(body);
            }

            @Override
            public void fail(String message) {
                loadingData = false;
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
                loadAll();
            }
        }));
    }

    private void render(final JSONObject body) {
        content.removeAllViews();
        if (options == null) options = new JSONObject();
        JSONArray classes = Common.arr(options, "classes");

        LinearLayout filter = Ui.card(host);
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
        dateRow.setVisibility(filterOpen ? View.VISIBLE : View.GONE);
        filter.addView(dateRow);

        if (api.isAdmin()) {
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
        }

        LinearLayout actions = Ui.row(host);
        actions.addView(Ui.button(host, "Filter", false, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                filterOpen = !filterOpen;
                dateRow.setVisibility(filterOpen ? View.VISIBLE : View.GONE);
            }
        }));
        LinearLayout.LayoutParams flp2 = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp2.leftMargin = dp(8);
        actions.addView(Ui.button(host, "Terapkan", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (classSpinner != null) classroomId = Common.selectedId(classSpinner, classIds);
                page = 1;
                host.showLoading("Memuat jurnal...");
                loadData();
            }
        }), flp2);
        LinearLayout.LayoutParams addLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        addLp.leftMargin = dp(8);
        actions.addView(Ui.button(host, "Tambah Jurnal", false, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openSchedulePicker();
            }
        }), addLp);
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ap.topMargin = dp(8);
        filter.addView(actions, ap);
        content.addView(filter);

        JSONObject stats = body.optJSONObject("stats");
        if (stats == null) stats = new JSONObject();
        int total = Ui.intVal(stats, "total", 0);
        int withAssessment = Ui.intVal(stats, "withAssessment", 0);
        int without = Ui.intVal(stats, "withoutAssessment", 0);
        int totalNilai = Ui.intVal(stats, "totalNilai", 0);
        Common.addStats(host, content,
                new String[]{"Total jurnal", "Dengan penilaian", "Tanpa penilaian", "Nilai tercatat", "Rata-rata nilai"},
                new String[]{String.valueOf(total), String.valueOf(withAssessment), String.valueOf(without),
                        String.valueOf(totalNilai), stats.has("averageScore") && !stats.isNull("averageScore")
                        ? Ui.num(Ui.doubleVal(stats, "averageScore", Double.NaN)) : "-"},
                new String[]{"Sesuai filter periode",
                        total > 0 ? Common.pct(withAssessment * 100.0 / total) + " dari total" : "Belum ada jurnal",
                        total > 0 ? Common.pct(without * 100.0 / total) + " dari total" : "Belum ada jurnal",
                        withAssessment + " jurnal berpenilaian",
                        totalNilai > 0 ? "Dari " + totalNilai + " nilai" : "Belum ada nilai"},
                new int[]{R.drawable.ic_journal, R.drawable.ic_assessment, R.drawable.ic_journal,
                        R.drawable.ic_assessment, R.drawable.ic_reports});

        String periodLabel = from.equals(to) ? "Hari ini" : "Periode " + from + " s.d. " + to;
        Common.addSectionHeader(host, content, "Rekap Jurnal", "Total " + total + " jurnal · " + periodLabel);
        JSONArray items = Common.arr(body, "items");
        if (items.length() == 0) {
            content.addView(emptyView("Belum ada jurnal pada periode ini. Klik Tambah Jurnal untuk mengisi jurnal."));
        } else {
            for (int i = 0; i < items.length(); i++) {
                final JSONObject row = Common.obj(items, i);
                if (row == null) continue;
                LinearLayout card = Ui.card(host);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(8);
                LinearLayout head = Ui.row(host);
                head.addView(Ui.text(host, Ui.str(row, "mapel"), 15, Ui.TEXT, true));
                TextView chip = Common.chip(host, Ui.str(row, "classroom"));
                LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                cp.leftMargin = dp(8);
                head.addView(chip, cp);
                card.addView(head);
                card.addView(Ui.text(host, Ui.longDate(Ui.str(row, "date")) + " · " + Ui.str(row, "hari")
                        + " · Jam ke-" + Ui.intVal(row, "jamKe", 0) + " · " + Ui.str(row, "jamMulai")
                        + "–" + Ui.str(row, "jamSelesai")
                        + (api.isAdmin() && Ui.str(row, "teacherName").length() > 0
                        ? " · " + Ui.str(row, "teacherName") : ""), 12, Ui.MUTED, false));
                LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                mlp.topMargin = dp(6);
                TextView materi = Ui.text(host, Ui.str(row, "materi"), 13, Ui.TEXT, false);
                materi.setMaxLines(4);
                card.addView(materi, mlp);
                LinearLayout badges = Ui.row(host);
                if (row.optBoolean("hasAssessment", false)) {
                    badges.addView(Ui.badge(host, "Ada penilaian", Ui.TABLE_HEADER, Ui.PETROL));
                    String detail = Ui.str(row, "assessmentName");
                    if (detail.length() == 0) detail = Ui.str(row, "assessmentType");
                    if (detail.length() == 0) detail = "Penilaian";
                    if (!row.isNull("assessmentWeight")) detail += " (" + Ui.numField(row, "assessmentWeight") + "%)";
                    detail += " • " + Ui.intVal(row, "jumlahSiswa", 0) + " siswa";
                    if (row.has("rataRata") && !row.isNull("rataRata")) {
                        detail += " • rata-rata " + Ui.numField(row, "rataRata");
                    }
                    LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    tp.leftMargin = dp(8);
                    card.addView(badges);
                    card.addView(Ui.text(host, detail, 12, Ui.MUTED, false), tp);
                } else {
                    badges.addView(Ui.badge(host, "Tanpa penilaian", Ui.MUTED_BG, Ui.MUTED));
                    card.addView(badges);
                }
                LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                bp.topMargin = dp(8);
                card.addView(Ui.smallButton(host, "Edit Jurnal", new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        host.push(new JournalFormScreen(host, Ui.str(row, "scheduleId"), Ui.str(row, "date")));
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
                        host.showLoading("Memuat jurnal...");
                        loadData();
                    }
                });
    }

    private void openSchedulePicker() {
        if (schedules.length() == 0) {
            Ui.alert(host, "Belum ada jadwal", "Belum ada jadwal mengajar. Tambahkan jadwal terlebih dahulu.");
            return;
        }
        LinearLayout form = Ui.column(host, 0);
        final Spinner scheduleSp = Ui.spinner(host);
        final List<String> scheduleIds = new ArrayList<String>();
        List<String> labels = new ArrayList<String>();
        for (int i = 0; i < schedules.length(); i++) {
            JSONObject s = Common.obj(schedules, i);
            if (s == null) continue;
            scheduleIds.add(Ui.str(s, "id"));
            labels.add(Ui.str(s, "hari") + " jam ke-" + Ui.intVal(s, "jamKe", 0) + " · "
                    + Ui.str(s, "mapel") + " · " + Ui.str(s, "classroom"));
        }
        Common.setupSpinner(scheduleSp, labels, scheduleIds, "");
        Common.wrapSpinner(host, form, "Jadwal", scheduleSp);
        final Ui.DateView dateView = Ui.dateField(host, Common.today(), null);
        Common.dateWrap(host, form, "Tanggal", dateView);

        Ui.formDialog(host, "Pilih Jadwal & Tanggal", form, "Buka", new Ui.Submit() {
            @Override
            public boolean run() {
                String sid = Common.selectedId(scheduleSp, scheduleIds);
                if (sid.length() == 0) {
                    host.toast("Pilih jadwal.");
                    return false;
                }
                if (dateView.value.length() == 0) {
                    host.toast("Pilih tanggal.");
                    return false;
                }
                host.push(new JournalFormScreen(host, sid, dateView.value));
                return true;
            }
        });
    }
}
