package id.my.bethari.jurnal;

import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class ReportsScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONArray classes = new JSONArray();
    private String classId = "";
    private String from = Common.monthStart();
    private String to = Common.today();
    private Spinner classSpinner;
    private List<String> classIds = new ArrayList<String>();
    private Ui.DateView fromField;
    private Ui.DateView toField;

    public ReportsScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Laporan";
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
        host.showLoading("Memuat laporan...");
        String path = "/reports?from=" + from + "&to=" + to
                + (classId.length() > 0 ? "&classroomId=" + classId : "");
        api.get(path, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                classes = Common.arr(body, "classes");
                String selected = Ui.str(body, "selectedClassId");
                if (selected.length() > 0) classId = selected;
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

    private void render(final JSONObject body) {
        content.removeAllViews();
        LinearLayout filter = Ui.card(host);
        classSpinner = Ui.spinner(host);
        List<String> labels = new ArrayList<String>();
        classIds = new ArrayList<String>();
        for (int i = 0; i < classes.length(); i++) {
            JSONObject c = Common.obj(classes, i);
            if (c == null) continue;
            labels.add(Ui.str(c, "classroom"));
            classIds.add(Ui.str(c, "id"));
        }
        Common.setupSpinner(classSpinner, labels, classIds, classId);
        Common.wrapSpinner(host, filter, "Kelas", classSpinner);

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
        filter.addView(dateRow);
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ap.topMargin = dp(8);
        filter.addView(Ui.button(host, "Terapkan", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                classId = Common.selectedId(classSpinner, classIds);
                host.showLoading("Memuat laporan...");
                load();
            }
        }), ap);
        content.addView(filter);

        JSONObject summary = body.optJSONObject("summary");
        if (summary == null) summary = new JSONObject();
        double attendance = summary.has("attendancePercent") && !summary.isNull("attendancePercent")
                ? Ui.doubleVal(summary, "attendancePercent", Double.NaN) : Double.NaN;
        int totalHadir = Ui.intVal(summary, "totalHadir", 0);
        int totalAttendance = Ui.intVal(summary, "totalAttendance", 0);
        int journalCount = Ui.intVal(summary, "journalCount", 0);
        int journalsAssessed = Ui.intVal(summary, "journalsWithAssessment", 0);
        int assessmentCount = Ui.intVal(summary, "assessmentCount", 0);
        int jenis = Ui.intVal(summary, "jenisPenilaian", 0);
        int scoreCount = Ui.intVal(summary, "scoreCount", 0);
        String avg = summary.has("averageScore") && !summary.isNull("averageScore")
                ? Ui.num(Ui.doubleVal(summary, "averageScore", Double.NaN)) : "-";
        Common.addStats(host, content,
                new String[]{"Kehadiran kelas", "Jurnal tercatat", "Penilaian", "Rata-rata nilai", "Presensi tercatat"},
                new String[]{
                        Double.isNaN(attendance) ? "-" : Common.pct(attendance),
                        String.valueOf(journalCount),
                        String.valueOf(assessmentCount),
                        avg,
                        String.valueOf(totalAttendance)},
                new String[]{
                        totalAttendance > 0 ? totalHadir + " dari " + totalAttendance + " presensi" : "Belum ada presensi",
                        journalsAssessed + " dengan penilaian",
                        jenis + " jenis penilaian",
                        scoreCount > 0 ? "Dari " + scoreCount + " nilai" : "Belum ada nilai",
                        Ui.intVal(summary, "studentCount", 0) + " siswa"},
                new int[]{R.drawable.ic_attendance, R.drawable.ic_journal, R.drawable.ic_assessment,
                        R.drawable.ic_reports, R.drawable.ic_students});

        // Rekap Kehadiran
        Common.addSectionHeader(host, content, "Rekap Kehadiran", Ui.intVal(summary, "studentCount", 0)
                + " siswa · " + totalAttendance + " presensi tercatat");
        JSONArray att = Common.arr(body, "attendance");
        if (att.length() == 0) {
            content.addView(emptyView("Belum ada data kehadiran pada periode ini."));
        } else {
            List<String[]> rows = new ArrayList<String[]>();
            for (int i = 0; i < att.length(); i++) {
                JSONObject r = Common.obj(att, i);
                if (r == null) continue;
                rows.add(new String[]{
                        Ui.str(r, "name"),
                        String.valueOf(Ui.intVal(r, "hadir", 0)),
                        String.valueOf(Ui.intVal(r, "sakit", 0)),
                        String.valueOf(Ui.intVal(r, "izin", 0)),
                        String.valueOf(Ui.intVal(r, "alpa", 0)),
                        r.has("percent") && !r.isNull("percent") ? Common.pct(Ui.doubleVal(r, "percent", Double.NaN)) : "-"
                });
            }
            content.addView(Ui.gridTable(host,
                    new String[]{"Nama", "Hadir", "Sakit", "Izin", "Alpa", "%"}, rows, 150, 54));
        }

        // Rekap Jurnal
        Common.addSectionHeader(host, content, "Rekap Jurnal", journalCount + " jurnal");
        JSONArray journals = Common.arr(body, "journals");
        if (journals.length() == 0) {
            content.addView(emptyView("Belum ada jurnal pada periode ini."));
        } else {
            for (int i = 0; i < journals.length(); i++) {
                JSONObject row = Common.obj(journals, i);
                if (row == null) continue;
                LinearLayout card = Ui.card(host);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(8);
                card.addView(Ui.text(host, Ui.str(row, "mapel") + " · " + Ui.longDate(Ui.str(row, "date")),
                        14, Ui.TEXT, true));
                card.addView(Ui.text(host, Ui.str(row, "hari") + " · Jam ke-" + Ui.intVal(row, "jamKe", 0)
                        + " · " + Ui.str(row, "jamMulai") + "–" + Ui.str(row, "jamSelesai")
                        + (Ui.str(row, "teacherName").length() > 0 ? " · " + Ui.str(row, "teacherName") : ""),
                        12, Ui.MUTED, false));
                LinearLayout.LayoutParams mtp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                mtp.topMargin = dp(4);
                card.addView(Ui.text(host, Ui.str(row, "materi"), 13, Ui.TEXT, false), mtp);
                if (row.optBoolean("hasAssessment", false)) {
                    String detail = Ui.str(row, "assessmentName");
                    if (detail.length() == 0) detail = Ui.str(row, "weightName");
                    if (detail.length() == 0) detail = "Penilaian";
                    if (!row.isNull("weight")) detail += " (" + Ui.numField(row, "weight") + "%)";
                    detail += " · " + Ui.intVal(row, "jumlah", 0) + " siswa";
                    if (!row.isNull("rata")) detail += " · rata-rata " + Ui.numField(row, "rata");
                    card.addView(Ui.text(host, detail, 12, Ui.MUTED, false));
                } else {
                    card.addView(Ui.badge(host, "Tanpa penilaian", Ui.MUTED_BG, Ui.MUTED));
                }
                content.addView(card, lp);
            }
        }

        // Rekap Nilai
        JSONObject rekap = body.optJSONObject("rekap");
        JSONArray columns = rekap != null ? Common.arr(rekap, "columns") : new JSONArray();
        JSONArray rows = rekap != null ? Common.arr(rekap, "rows") : new JSONArray();
        Common.addSectionHeader(host, content, "Rekap Nilai", assessmentCount + " penilaian · "
                + rows.length() + " siswa");
        if (columns.length() == 0) {
            content.addView(emptyView("Belum ada nilai pada periode ini."));
        } else {
            content.addView(Ui.rekapTable(host, columns, rows));
        }
    }
}
