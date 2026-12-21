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

public class ClassesScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject options;
    private JSONArray classes = new JSONArray();

    public ClassesScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Kelas";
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
        host.showLoading("Memuat kelas...");
        api.options(true, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                options = body;
                api.get("/classes?pageSize=100", new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        classes = Common.arr(res, "items");
                        render();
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

    private void showError(final String message) {
        content.removeAllViews();
        content.addView(errorView(message, new Runnable() {
            @Override
            public void run() {
                load();
            }
        }));
    }

    private void render() {
        content.removeAllViews();
        LinearLayout top = Ui.row(host);
        LinearLayout textCol = Ui.column(host, 0);
        textCol.addView(Ui.sectionTitle(host, "Daftar Kelas"));
        textCol.addView(Ui.muted(host, "Total " + classes.length() + " kelas · urut natural"));
        top.addView(textCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openForm(null);
            }
        }));
        content.addView(top);

        if (classes.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            content.addView(emptyView("Belum ada kelas. Klik Tambah untuk membuat kelas pertama."), lp);
            return;
        }
        for (int i = 0; i < classes.length(); i++) {
            final JSONObject row = Common.obj(classes, i);
            if (row == null) continue;
            LinearLayout card = Ui.card(host);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            LinearLayout head = Ui.row(host);
            head.addView(Ui.text(host, Ui.str(row, "classroom"), 16, Ui.TEXT, true));
            TextView chip = Common.chipMuted(host, Ui.intVal(row, "studentCount", 0) + " siswa");
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            cp.leftMargin = dp(8);
            head.addView(chip, cp);
            card.addView(head);
            String wali = Ui.str(row, "teacherName");
            card.addView(Ui.text(host, wali.length() > 0 ? "Wali kelas: " + wali : "Wali kelas: belum ditentukan",
                    13, Ui.MUTED, false));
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
    }

    private void confirmDelete(final JSONObject row) {
        String extra = Ui.intVal(row, "studentCount", 0) > 0
                ? " Kelas ini berisi " + Ui.intVal(row, "studentCount", 0)
                + " siswa; siswa tidak dihapus tetapi kehilangan kelas." : "";
        Ui.confirm(host, "Hapus Kelas?", "Hapus kelas " + Ui.str(row, "classroom") + "?" + extra, "Hapus", new Runnable() {
            @Override
            public void run() {
                host.showLoading("Menghapus kelas...");
                api.delete("/classes/" + Ui.str(row, "id"), new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        host.toast("Kelas dihapus.");
                        load();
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
        JSONArray teachers = Common.arr(options, "teachers");
        LinearLayout form = Ui.column(host, 0);
        final EditText name = Ui.textInput(host, "Contoh: X 1");
        if (editing != null) name.setText(Ui.str(editing, "classroom"));
        Common.wrapField(host, form, "Nama kelas", name);

        final Spinner wali = Ui.spinner(host);
        List<String> labels = new ArrayList<String>();
        final List<String> ids = new ArrayList<String>();
        labels.add("— Belum ditentukan —");
        ids.add("");
        for (int i = 0; i < teachers.length(); i++) {
            JSONObject t = Common.obj(teachers, i);
            if (t == null) continue;
            labels.add(Ui.str(t, "name"));
            ids.add(Ui.str(t, "id"));
        }
        Common.setupSpinner(wali, labels, ids, editing != null ? Ui.str(editing, "teacherId") : "");
        Common.wrapSpinner(host, form, "Wali kelas", wali);

        Ui.formDialog(host, editing == null ? "Tambah Kelas" : "Edit Kelas", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String nameVal = name.getText().toString().trim();
                if (nameVal.length() == 0) {
                    host.toast("Nama kelas wajib diisi.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("classroom", nameVal);
                    String teacherId = Common.selectedId(wali, ids);
                    if (teacherId.length() > 0) body.put("teacherId", teacherId);
                    else body.put("teacherId", JSONObject.NULL);
                    host.showLoading("Menyimpan kelas...");
                    Api.Cb cb = new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Kelas disimpan.");
                            api.invalidateOptions();
                            load();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    };
                    if (editing == null) api.post("/classes", body, cb);
                    else api.put("/classes/" + Ui.str(editing, "id"), body, cb);
                } catch (Exception e) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }
}
