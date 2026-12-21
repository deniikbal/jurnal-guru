package id.my.bethari.jurnal;

import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class AttendanceScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject options;
    private Ui.DateView fromField;
    private Ui.DateView toField;
    private Spinner classSpinner;
    private List<String> classIds = new ArrayList<String>();
    private String from = Common.monthStart();
    private String to = Common.today();
    private String classroomId = "";
    private int page = 1;

    public AttendanceScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Kehadiran";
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
        host.showLoading("Memuat kehadiran...");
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
        String q = "?from=" + from + "&to=" + to + "&page=" + page + "&pageSize=10"
                + (classroomId.length() > 0 ? "&classroomId=" + classroomId : "");
        api.get("/attendance" + q, new Api.Cb() {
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
        actions.addView(Ui.button(host, "Terapkan", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (classSpinner != null) classroomId = Common.selectedId(classSpinner, classIds);
                page = 1;
                host.showLoading("Memuat kehadiran...");
                loadData();
            }
        }));
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ap.topMargin = dp(8);
        filter.addView(actions, ap);
        content.addView(filter);

        renderTodaySchedules(body);

        JSONObject stats = body.optJSONObject("stats");
        if (stats == null) stats = new JSONObject();
        int total = Ui.intVal(stats, "total", 0);
        int hadir = Ui.intVal(stats, "hadir", 0);
        int sakit = Ui.intVal(stats, "sakit", 0);
        int izin = Ui.intVal(stats, "izin", 0);
        int alpa = Ui.intVal(stats, "alpa", 0);
        int sessions = Ui.intVal(stats, "sessions", 0);
        Common.addStats(host, content,
                new String[]{"Total presensi", "Hadir", "Sakit", "Izin", "Alpa"},
                new String[]{String.valueOf(total), String.valueOf(hadir), String.valueOf(sakit),
                        String.valueOf(izin), String.valueOf(alpa)},
                new String[]{sessions + " sesi tercatat",
                        total > 0 ? Common.pct(hadir * 100.0 / total) : "Belum ada presensi",
                        total > 0 ? Common.pct(sakit * 100.0 / total) : "Belum ada presensi",
                        total > 0 ? Common.pct(izin * 100.0 / total) : "Belum ada presensi",
                        total > 0 ? Common.pct(alpa * 100.0 / total) : "Belum ada presensi"},
                new int[]{R.drawable.ic_attendance, R.drawable.ic_attendance, R.drawable.ic_error,
                        R.drawable.ic_schedule, R.drawable.ic_error});

        Common.addSectionHeader(host, content, "Rekap per Sesi", "Periode " + from + " s.d. " + to);
        JSONArray items = Common.arr(body, "items");
        if (items.length() == 0) {
            content.addView(emptyView("Belum ada data kehadiran pada periode ini. Isi kehadiran dari jadwal yang tersedia."));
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
                card.addView(Ui.text(host, Ui.longDate(Ui.str(row, "date")) + " · " + Ui.str(row, "hari")
                        + " · Jam ke-" + Ui.intVal(row, "jamKe", 0) + " · " + Ui.str(row, "jamMulai")
                        + "–" + Ui.str(row, "jamSelesai")
                        + (api.isAdmin() && Ui.str(row, "teacherName").length() > 0
                        ? " · " + Ui.str(row, "teacherName") : ""), 12, Ui.MUTED, false));
                LinearLayout badges = Ui.row(host);
                badges.setPadding(0, dp(8), 0, 0);
                badges.addView(Ui.badge(host, "Hadir " + Ui.intVal(row, "hadir", 0), Ui.TABLE_HEADER, Ui.PETROL));
                addBadge(badges, "Sakit " + Ui.intVal(row, "sakit", 0));
                addBadge(badges, "Izin " + Ui.intVal(row, "izin", 0));
                int rowAlpa = Ui.intVal(row, "alpa", 0);
                badges.addView(Ui.badge(host, "Alpa " + rowAlpa,
                        rowAlpa > 0 ? 0xFFF9D9D5 : Ui.MUTED_BG, rowAlpa > 0 ? Ui.DANGER : Ui.MUTED));
                card.addView(badges);
                final String scheduleId = Ui.str(row, "scheduleId");
                final String date = Ui.str(row, "date");
                card.addView(Ui.smallButton(host, "Detail / Isi Kehadiran", new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        host.push(new AttendanceFormScreen(host, scheduleId, date));
                    }
                }));
                content.addView(card, lp);
            }
        }
        Common.addPager(host, content, Ui.intVal(body, "page", 1), Ui.intVal(body, "totalPages", 1),
                new Common.PagerCb() {
                    @Override
                    public void go(int p) {
                        page = p;
                        host.showLoading("Memuat kehadiran...");
                        loadData();
                    }
                });
    }

    private void renderTodaySchedules(JSONObject body) {
        String todayDate = Ui.str(body, "todayDate");
        if (todayDate.length() == 0) todayDate = Common.today();
        final String formDate = todayDate;
        String todayHari = Ui.str(body, "todayHari");
        Common.addSectionHeader(host, content, "Jadwal Hari Ini",
                Ui.longDate(todayDate) + (todayHari.length() > 0 ? " · " + todayHari : ""));

        JSONArray schedules = Common.arr(body, "todaySchedules");
        if (schedules.length() == 0) {
            LinearLayout empty = Ui.card(host);
            empty.setGravity(android.view.Gravity.CENTER);
            empty.setPadding(dp(20), dp(18), dp(20), dp(18));
            empty.addView(Ui.iconBox(host, R.drawable.ic_schedule, 42, 22,
                    Common.iconTileBg(R.drawable.ic_schedule), Common.iconTileTint(R.drawable.ic_schedule)));
            String message = api.isAdmin() && classroomId.length() > 0
                    ? "Tidak ada jadwal hari ini untuk kelas yang dipilih."
                    : "Tidak ada jadwal mengajar hari ini. Kehadiran bisa diisi lewat rekap sesi di bawah.";
            TextView t = Ui.text(host, message, 13, Ui.MUTED, false);
            t.setLineSpacing(0, 1.2f);
            t.setGravity(android.view.Gravity.CENTER);
            LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tp.topMargin = dp(10);
            empty.addView(t, tp);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            content.addView(empty, lp);
            return;
        }

        for (int i = 0; i < schedules.length(); i++) {
            final JSONObject row = Common.obj(schedules, i);
            if (row == null) continue;
            final String scheduleId = Ui.str(row, "scheduleId");
            final int filled = Ui.intVal(row, "filled", 0);

            LinearLayout card = Ui.card(host);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);

            LinearLayout head = Ui.row(host);
            head.setGravity(android.view.Gravity.TOP);
            LinearLayout box = Ui.iconBox(host, R.drawable.ic_schedule, 34, 18,
                    Common.iconTileBg(R.drawable.ic_schedule), Common.iconTileTint(R.drawable.ic_schedule));
            LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(dp(34), dp(34));
            blp.rightMargin = dp(10);
            head.addView(box, blp);

            LinearLayout col = Ui.column(host, 0);
            LinearLayout titleRow = Ui.row(host);
            titleRow.addView(Ui.text(host, Ui.str(row, "mapel"), 15, Ui.TEXT, true));
            TextView chip = Common.chip(host, Ui.str(row, "classroom"));
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            cp.leftMargin = dp(8);
            titleRow.addView(chip, cp);
            col.addView(titleRow);

            String meta = "Jam ke-" + Ui.intVal(row, "jamKe", 0) + " · "
                    + Ui.str(row, "jamMulai") + "-" + Ui.str(row, "jamSelesai");
            if (api.isAdmin() && Ui.str(row, "teacherName").length() > 0) {
                meta += " · " + Ui.str(row, "teacherName");
            }
            TextView metaView = Ui.text(host, meta, 12, Ui.MUTED, false);
            LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            mlp.topMargin = dp(4);
            col.addView(metaView, mlp);

            TextView status = filled > 0
                    ? Ui.badge(host, "Sudah diisi (" + filled + " siswa)", Ui.SUCCESS_BG, Ui.SUCCESS)
                    : Ui.badge(host, "Belum diisi", Ui.WARNING_BG, Ui.WARNING);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            slp.topMargin = dp(8);
            col.addView(status, slp);
            head.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            card.addView(head);

            Button action = Ui.button(host, filled > 0 ? "Edit Kehadiran" : "Isi Kehadiran", filled == 0,
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            host.push(new AttendanceFormScreen(host, scheduleId, formDate));
                        }
                    });
            Ui.setIcon(action, filled > 0 ? R.drawable.ic_edit : R.drawable.ic_attendance,
                    filled > 0 ? Ui.PETROL : Ui.WHITE);
            LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            ap.topMargin = dp(10);
            card.addView(action, ap);
            content.addView(card, lp);
        }
    }

    private void addBadge(LinearLayout parent, String text) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(6);
        parent.addView(Ui.badge(host, text, Ui.MUTED_BG, Ui.MUTED), lp);
    }
}
