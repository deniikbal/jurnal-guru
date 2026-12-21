package id.my.bethari.jurnal;

import android.text.InputType;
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

public class ScheduleScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject options;
    private JSONArray schedules = new JSONArray();
    private String filterClassId = "";
    private boolean initializingFilter = false;

    public ScheduleScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Jadwal";
    }

    @Override
    public View createView() {
        LinearLayout page = Ui.column(host, 16);
        page.setBackgroundColor(Ui.PAGE_BG);
        content = Ui.column(host, 0);
        page.addView(content);
        scroll = Ui.scroll(host, page);
        loadAll();
        return scroll;
    }

    private void loadAll() {
        host.showLoading("Memuat jadwal...");
        api.options(true, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                options = body;
                loadSchedules();
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                showError(message);
            }
        });
    }

    private void loadSchedules() {
        String q = filterClassId.length() > 0 ? "?classroomId=" + filterClassId : "";
        api.get("/schedules" + q, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                schedules = Common.arr(body, "items");
                render();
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
                loadAll();
            }
        }));
    }

    private void render() {
        content.removeAllViews();
        if (options == null) options = new JSONObject();

        LinearLayout top = Ui.row(host);
        if (api.isAdmin()) {
            final Spinner classSpinner = Ui.spinner(host);
            final JSONArray classes = Common.arr(options, "classes");
            List<String> labels = new ArrayList<String>();
            final List<String> ids = new ArrayList<String>();
            labels.add("Semua kelas");
            ids.add("");
            for (int i = 0; i < classes.length(); i++) {
                JSONObject c = Common.obj(classes, i);
                if (c == null) continue;
                labels.add(Ui.str(c, "classroom"));
                ids.add(Ui.str(c, "id"));
            }
            Common.setupSpinner(classSpinner, labels, ids, filterClassId);
            LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            top.addView(classSpinner, sp);
            initializingFilter = true;
            classSpinner.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
                @Override
                public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) {
                    if (initializingFilter) {
                        initializingFilter = false;
                        return;
                    }
                    filterClassId = Common.selectedId(classSpinner, ids);
                    host.showLoading("Memuat jadwal...");
                    loadSchedules();
                }

                @Override
                public void onNothingSelected(android.widget.AdapterView<?> parent) {
                }
            });
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rp.leftMargin = dp(8);
            top.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openForm(null);
                }
            }), rp);
        } else {
            top.addView(Ui.muted(host, "Jadwal mengajar Anda."), new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            top.addView(Ui.smallButton(host, "Muat ulang", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    host.showLoading("Memuat jadwal...");
                    loadSchedules();
                }
            }));
        }
        content.addView(top);

        LinearLayout refreshWrap = Ui.row(host);
        if (api.isAdmin()) {
            refreshWrap.addView(Ui.muted(host, "Total " + schedules.length() + " jadwal"), new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            refreshWrap.addView(Ui.smallButton(host, "Muat ulang", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    host.showLoading("Memuat jadwal...");
                    loadSchedules();
                }
            }));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            content.addView(refreshWrap, lp);
        }

        if (schedules.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            content.addView(emptyView(api.isAdmin()
                    ? "Belum ada jadwal. Klik Tambah untuk membuat jadwal pertama."
                    : "Anda belum diberi jadwal mengajar."), lp);
            return;
        }
        for (int i = 0; i < schedules.length(); i++) {
            final JSONObject row = Common.obj(schedules, i);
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
            card.addView(Ui.text(host, Ui.str(row, "hari") + " · Jam ke-" + Ui.intVal(row, "jamKe", 0)
                    + " · " + Ui.str(row, "jamMulai") + "–" + Ui.str(row, "jamSelesai"), 13, Ui.MUTED, false));
            card.addView(Ui.text(host, Ui.str(row, "teacherName").length() > 0
                    ? "Guru: " + Ui.str(row, "teacherName") : "Guru: -", 13, Ui.MUTED, false));
            if (api.isAdmin()) {
                LinearLayout actions = Ui.row(host);
                LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                ap.topMargin = dp(8);
                actions.addView(Ui.smallButton(host, "Edit", new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        openForm(row);
                    }
                }));
                LinearLayout.LayoutParams dp2 = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                dp2.leftMargin = dp(8);
                actions.addView(Ui.dangerButton(host, "Hapus", new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        confirmDelete(row);
                    }
                }), dp2);
                card.addView(actions, ap);
            }
            content.addView(card, lp);
        }
    }

    private void confirmDelete(final JSONObject row) {
        Ui.confirm(host, "Hapus Jadwal?", "Jadwal " + Ui.str(row, "mapel") + " di "
                + Ui.str(row, "classroom") + " (" + Ui.str(row, "hari") + " jam ke-"
                + Ui.intVal(row, "jamKe", 0) + ") akan dihapus.", "Hapus", new Runnable() {
            @Override
            public void run() {
                host.showLoading("Menghapus jadwal...");
                api.delete("/schedules/" + Ui.str(row, "id"), new Api.Cb() {
                    @Override
                    public void ok(JSONObject body) {
                        host.hideLoading();
                        host.toast("Jadwal dihapus.");
                        loadSchedules();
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

    private void openForm(final JSONObject editing) {
        if (options == null) options = new JSONObject();
        final JSONArray days = Common.arr(options, "days");
        final JSONArray subjects = Common.arr(options, "subjects");
        final JSONArray classes = Common.arr(options, "classes");
        final JSONArray teachers = Common.arr(options, "teachers");

        LinearLayout form = Ui.column(host, 0);
        final Spinner daySp = Ui.spinner(host);
        List<String> dayLabels = Common.labels(days, "mapel");
        if (days.length() > 0) {
            // days is array of strings, not objects; fallback below
        }

        List<String> dayOpts = new ArrayList<String>();
        String[] fallbackDays = {"Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"};
        for (int i = 0; i < days.length(); i++) {
            String d = days.optString(i, "");
            if (d.length() > 0) dayOpts.add(d);
        }
        if (dayOpts.isEmpty()) {
            for (String d : fallbackDays) dayOpts.add(d);
        }
        List<String> dayIds = new ArrayList<String>(dayOpts);
        String curDay = editing != null ? Ui.str(editing, "hari") : "Senin";
        Common.setupSpinner(daySp, dayOpts, dayIds, curDay);
        Common.wrapSpinner(host, form, "Hari", daySp);

        final EditText jamKe = Ui.numberInput(host, "Contoh: 1");
        jamKe.setInputType(InputType.TYPE_CLASS_NUMBER);
        if (editing != null) jamKe.setText(String.valueOf(Ui.intVal(editing, "jamKe", 1)));
        Common.wrapField(host, form, "Jam ke", jamKe);

        final Ui.TimeView mulai = Ui.timeField(host, editing != null ? Ui.str(editing, "jamMulai") : "07:00", null);
        Common.timeWrap(host, form, "Jam mulai", mulai);

        final Ui.TimeView selesai = Ui.timeField(host, editing != null ? Ui.str(editing, "jamSelesai") : "08:30", null);
        Common.timeWrap(host, form, "Jam selesai", selesai);

        final Spinner mapelSp = Ui.spinner(host);
        List<String> mapelLabels = Common.labels(subjects, "mapel");
        List<String> mapelIds = Common.ids(subjects);
        Common.setupSpinner(mapelSp, mapelLabels, mapelIds,
                editing != null ? Ui.str(editing, "mapelId") : "");
        Common.wrapSpinner(host, form, "Mata pelajaran", mapelSp);

        final Spinner classSp = Ui.spinner(host);
        List<String> classLabels = Common.labels(classes, "classroom");
        List<String> classIds = Common.ids(classes);
        Common.setupSpinner(classSp, classLabels, classIds,
                editing != null ? Ui.str(editing, "classroomId") : "");
        Common.wrapSpinner(host, form, "Kelas", classSp);

        final Spinner teacherSp = Ui.spinner(host);
        List<String> teacherLabels = new ArrayList<String>();
        List<String> teacherIds = new ArrayList<String>();
        teacherLabels.add("— Tanpa guru —");
        teacherIds.add("");
        for (int i = 0; i < teachers.length(); i++) {
            JSONObject t = Common.obj(teachers, i);
            if (t == null) continue;
            teacherLabels.add(Ui.str(t, "name"));
            teacherIds.add(Ui.str(t, "id"));
        }
        Common.setupSpinner(teacherSp, teacherLabels, teacherIds,
                editing != null ? Ui.str(editing, "teacherId") : "");
        Common.wrapSpinner(host, form, "Guru pengampu", teacherSp);

        Ui.formDialog(host, editing == null ? "Tambah Jadwal" : "Edit Jadwal", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                final String hari = (String) daySp.getSelectedItem();
                String jamKeRaw = jamKe.getText().toString().trim();
                int jamKeVal;
                try {
                    jamKeVal = Integer.parseInt(jamKeRaw);
                } catch (Exception e) {
                    host.toast("Jam ke harus berupa angka 1–10.");
                    return false;
                }
                if (jamKeVal < 1 || jamKeVal > 10) {
                    host.toast("Jam ke harus 1–10.");
                    return false;
                }
                if (mulai.value.length() == 0 || selesai.value.length() == 0) {
                    host.toast("Pilih jam mulai dan jam selesai.");
                    return false;
                }
                String mapelId = Common.selectedId(mapelSp, mapelIds);
                String classId = Common.selectedId(classSp, classIds);
                if (mapelId.length() == 0 || classId.length() == 0) {
                    host.toast("Pilih mapel dan kelas.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("hari", hari);
                    body.put("jamKe", jamKeVal);
                    body.put("jamMulai", mulai.value);
                    body.put("jamSelesai", selesai.value);
                    body.put("mapelId", mapelId);
                    body.put("classroomId", classId);
                    body.put("teacherId", Common.selectedId(teacherSp, teacherIds));
                    host.showLoading("Menyimpan jadwal...");
                    Api.Cb cb = new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Jadwal disimpan.");
                            loadSchedules();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    };
                    if (editing == null) api.post("/schedules", body, cb);
                    else api.put("/schedules/" + Ui.str(editing, "id"), body, cb);
                } catch (Exception e) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }
}
