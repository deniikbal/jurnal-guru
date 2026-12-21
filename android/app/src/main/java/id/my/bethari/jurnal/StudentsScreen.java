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

public class StudentsScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject options;
    private JSONArray items = new JSONArray();
    private JSONObject stats = new JSONObject();
    private JSONObject paging = new JSONObject();
    private int page = 1;
    private String q = "";
    private String classroomId = "";
    private EditText searchField;
    private Spinner classSpinner;
    private List<String> classIds = new ArrayList<String>();
    private JSONArray classes = new JSONArray();

    public StudentsScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Siswa";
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
        host.showLoading("Memuat data siswa...");
        api.options(true, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                options = body;
                classes = Common.arr(body, "classes");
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
        String path = "/students?page=" + page + "&pageSize=10"
                + (classroomId.length() > 0 ? "&classroomId=" + classroomId : "")
                + (q.length() > 0 ? "&q=" + android.net.Uri.encode(q) : "");
        api.get(path, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                items = Common.arr(body, "items");
                stats = body.optJSONObject("stats");
                if (stats == null) stats = new JSONObject();
                paging = body;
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
                loadOptions();
            }
        }));
    }

    private void render() {
        content.removeAllViews();
        LinearLayout top = Ui.row(host);
        LinearLayout tc = Ui.column(host, 0);
        tc.addView(Ui.sectionTitle(host, "Daftar Siswa"));
        tc.addView(Ui.muted(host, "Total " + Ui.intVal(stats, "total", 0) + " siswa · urut kelas lalu nama A–Z"));
        top.addView(tc, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openForm(null);
            }
        }));
        content.addView(top);

        LinearLayout summary = Ui.card(host);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.topMargin = dp(10);
        summary.addView(Ui.text(host, "Laki-laki " + Ui.intVal(stats, "male", 0)
                + " · Perempuan " + Ui.intVal(stats, "female", 0)
                + " · " + Ui.intVal(stats, "classes", 0) + " kelas", 13, Ui.TEXT, false));
        content.addView(summary, slp);

        LinearLayout filter = Ui.card(host);
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.topMargin = dp(10);
        searchField = Ui.textInput(host, "Cari nama atau NIS");
        searchField.setText(q);
        Common.wrapField(host, filter, "Pencarian", searchField);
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
        filter.addView(Ui.button(host, "Terapkan", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                q = searchField.getText().toString().trim();
                classroomId = Common.selectedId(classSpinner, classIds);
                page = 1;
                host.showLoading("Memuat data siswa...");
                loadData();
            }
        }), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        content.addView(filter, flp);

        if (items.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            content.addView(emptyView("Tidak ada data siswa yang cocok."), lp);
            return;
        }
        for (int i = 0; i < items.length(); i++) {
            final JSONObject row = Common.obj(items, i);
            if (row == null) continue;
            LinearLayout card = Ui.card(host);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            LinearLayout head = Ui.row(host);
            head.addView(Ui.text(host, Ui.str(row, "name"), 14, Ui.TEXT, true),
                    new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            String gender = "P".equals(Ui.str(row, "gender")) ? "Perempuan" : "Laki-laki";
            head.addView(Common.chipMuted(host, gender));
            card.addView(head);
            LinearLayout subRow = Ui.row(host);
            subRow.addView(Ui.text(host, "NIS " + Ui.str(row, "nis"), 12, Ui.MUTED, false));
            if (Ui.str(row, "classroomName").length() > 0) {
                LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                cp.leftMargin = dp(8);
                subRow.addView(Common.chip(host, Ui.str(row, "classroomName")), cp);
            }
            card.addView(subRow);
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
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dlp.leftMargin = dp(8);
            actions.addView(Ui.dangerButton(host, "Hapus", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    confirmDelete(row);
                }
            }), dlp);
            card.addView(actions, ap);
            content.addView(card, lp);
        }
        Common.addPager(host, content, Ui.intVal(paging, "page", 1),
                Ui.intVal(paging, "totalPages", 1), new Common.PagerCb() {
                    @Override
                    public void go(int p) {
                        page = p;
                        host.showLoading("Memuat data siswa...");
                        loadData();
                    }
                });
    }

    private void confirmDelete(final JSONObject row) {
        Ui.confirm(host, "Hapus Siswa?", "Data siswa \"" + Ui.str(row, "name") + "\" (NIS "
                + Ui.str(row, "nis") + ") akan dihapus permanen.", "Hapus", new Runnable() {
            @Override
            public void run() {
                host.showLoading("Menghapus siswa...");
                api.delete("/students/" + Ui.str(row, "id"), new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        host.toast("Data siswa dihapus.");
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

    private void openForm(final JSONObject editing) {
        LinearLayout form = Ui.column(host, 0);
        final EditText name = Ui.textInput(host, "Nama lengkap");
        if (editing != null) name.setText(Ui.str(editing, "name"));
        Common.wrapField(host, form, "Nama", name);

        final Spinner gender = Ui.spinner(host);
        List<String> gLabels = new ArrayList<String>();
        gLabels.add("Laki-laki");
        gLabels.add("Perempuan");
        List<String> gIds = new ArrayList<String>();
        gIds.add("L");
        gIds.add("P");
        Common.setupSpinner(gender, gLabels, gIds, editing != null ? Ui.str(editing, "gender") : "L");
        Common.wrapSpinner(host, form, "Gender", gender);

        final EditText nis = Ui.textInput(host, "Contoh: 2024001");
        if (editing != null) nis.setText(Ui.str(editing, "nis"));
        Common.wrapField(host, form, "NIS", nis);

        final Spinner classSp = Ui.spinner(host);
        List<String> cLabels = new ArrayList<String>();
        final List<String> cIds = new ArrayList<String>();
        for (int i = 0; i < classes.length(); i++) {
            JSONObject c = Common.obj(classes, i);
            if (c == null) continue;
            cLabels.add(Ui.str(c, "classroom"));
            cIds.add(Ui.str(c, "id"));
        }
        if (cLabels.isEmpty()) {
            host.toast("Belum ada kelas.");
            return;
        }
        Common.setupSpinner(classSp, cLabels, cIds, editing != null ? Ui.str(editing, "classroomId") : "");
        Common.wrapSpinner(host, form, "Kelas", classSp);

        Ui.formDialog(host, editing == null ? "Tambah Siswa" : "Edit Siswa", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String nameVal = name.getText().toString().trim();
                String nisVal = nis.getText().toString().trim();
                if (nameVal.length() < 2) {
                    host.toast("Nama minimal 2 karakter.");
                    return false;
                }
                if (nisVal.length() == 0) {
                    host.toast("NIS wajib diisi.");
                    return false;
                }
                String classId = Common.selectedId(classSp, cIds);
                if (classId.length() == 0) {
                    host.toast("Pilih kelas.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("name", nameVal);
                    body.put("gender", Common.selectedId(gender, gIds));
                    body.put("nis", nisVal);
                    body.put("classroomId", classId);
                    host.showLoading("Menyimpan data siswa...");
                    Api.Cb cb = new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Data siswa disimpan.");
                            loadData();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    };
                    if (editing == null) api.post("/students", body, cb);
                    else api.put("/students/" + Ui.str(editing, "id"), body, cb);
                } catch (Exception e) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }
}
