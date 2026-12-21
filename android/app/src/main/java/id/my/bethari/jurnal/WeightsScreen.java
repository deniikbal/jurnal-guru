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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class WeightsScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONObject lastBody;
    private JSONArray subjects = new JSONArray();
    private String filterSubjectId = "";
    private Spinner filterSpinner;
    private List<String> filterIds = new ArrayList<String>();

    public WeightsScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Bobot Nilai";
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
        host.showLoading("Memuat bobot nilai...");
        String q = filterSubjectId.length() > 0 ? "?subjectId=" + filterSubjectId : "";
        api.get("/grade-weights" + q, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                lastBody = body;
                subjects = Common.arr(body, "subjects");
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
        JSONArray items = Common.arr(body, "items");

        LinearLayout top = Ui.row(host);
        filterSpinner = Ui.spinner(host);
        List<String> labels = new ArrayList<String>();
        filterIds = new ArrayList<String>();
        labels.add("Semua mapel");
        filterIds.add("");
        for (int i = 0; i < subjects.length(); i++) {
            JSONObject s = Common.obj(subjects, i);
            if (s == null) continue;
            labels.add(Ui.str(s, "mapel"));
            filterIds.add(Ui.str(s, "id"));
        }
        Common.setupSpinner(filterSpinner, labels, filterIds, filterSubjectId);
        top.addView(filterSpinner, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ap.leftMargin = dp(8);
        top.addView(Ui.button(host, "Terapkan", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                filterSubjectId = Common.selectedId(filterSpinner, filterIds);
                host.showLoading("Memuat bobot nilai...");
                load();
            }
        }), ap);
        content.addView(top);
        LinearLayout addRow = Ui.row(host);
        LinearLayout.LayoutParams addLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        addLp.topMargin = dp(8);
        addRow.addView(Ui.muted(host, "Total " + items.length() + " jenis penilaian"), new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        addRow.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openForm(null);
            }
        }));
        content.addView(addRow, addLp);

        Map<String, Double> totals = new HashMap<String, Double>();
        Map<String, String> names = new HashMap<String, String>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject w = Common.obj(items, i);
            if (w == null) continue;
            String sid = Ui.str(w, "subjectId");
            double cur = totals.containsKey(sid) ? totals.get(sid) : 0;
            totals.put(sid, cur + Ui.doubleVal(w, "weight", 0));
            names.put(sid, Ui.str(w, "subjectName"));
        }
        if (!totals.isEmpty()) {
            LinearLayout totalCard = Ui.card(host);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            totalCard.addView(Ui.text(host, "Total bobot per mapel", 13, Ui.MUTED, true));
            for (String sid : totals.keySet()) {
                double t = totals.get(sid);
                LinearLayout line = Ui.row(host);
                line.addView(Ui.text(host, names.get(sid), 13, Ui.TEXT, true),
                        new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                line.addView(Ui.text(host, Ui.num(t) + "% / 100%", 13, t > 100.001 ? Ui.DANGER : Ui.PETROL, true));
                totalCard.addView(line);
            }
            content.addView(totalCard, lp);
        }

        if (items.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            content.addView(emptyView("Belum ada bobot nilai. Klik Tambah untuk menambah jenis penilaian."), lp);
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
            head.addView(Ui.text(host, Ui.str(row, "name"), 15, Ui.TEXT, true));
            TextView chip = Common.chip(host, Ui.numField(row, "weight") + "%");
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            cp.leftMargin = dp(8);
            head.addView(chip, cp);
            card.addView(head);
            card.addView(Ui.text(host, "Mapel: " + Ui.str(row, "subjectName"), 12, Ui.MUTED, false));
            LinearLayout actions = Ui.row(host);
            LinearLayout.LayoutParams ap2 = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            ap2.topMargin = dp(8);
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
            card.addView(actions, ap2);
            content.addView(card, lp);
        }
    }

    private void confirmDelete(final JSONObject row) {
        Ui.confirm(host, "Hapus Bobot Nilai?", "Hapus " + Ui.str(row, "name") + " ("
                + Ui.numField(row, "weight") + "%) untuk mapel " + Ui.str(row, "subjectName") + "?", "Hapus", new Runnable() {
            @Override
            public void run() {
                host.showLoading("Menghapus bobot nilai...");
                api.delete("/grade-weights/" + Ui.str(row, "id"), new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        host.toast("Bobot nilai dihapus.");
                        api.invalidateOptions();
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
        LinearLayout form = Ui.column(host, 0);
        final Spinner subjectSp = Ui.spinner(host);
        List<String> labels = new ArrayList<String>();
        final List<String> ids = new ArrayList<String>();
        for (int i = 0; i < subjects.length(); i++) {
            JSONObject s = Common.obj(subjects, i);
            if (s == null) continue;
            labels.add(Ui.str(s, "mapel"));
            ids.add(Ui.str(s, "id"));
        }
        if (labels.isEmpty()) {
            host.toast("Belum ada mapel.");
            return;
        }
        Common.setupSpinner(subjectSp, labels, ids, editing != null ? Ui.str(editing, "subjectId") : "");
        Common.wrapSpinner(host, form, "Mata pelajaran", subjectSp);
        final EditText name = Ui.textInput(host, "Contoh: Ulangan Harian");
        if (editing != null) name.setText(Ui.str(editing, "name"));
        Common.wrapField(host, form, "Nama jenis penilaian", name);
        final EditText weight = Ui.numberInput(host, "Contoh: 20");
        if (editing != null) weight.setText(Ui.numField(editing, "weight"));
        Common.wrapField(host, form, "Bobot (%)", weight);
        Ui.formDialog(host, editing == null ? "Tambah Bobot Nilai" : "Edit Bobot Nilai", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String nameVal = name.getText().toString().trim();
                String weightRaw = weight.getText().toString().trim();
                if (nameVal.length() < 2) {
                    host.toast("Nama jenis penilaian minimal 2 karakter.");
                    return false;
                }
                double w = Ui.parseDouble(weightRaw);
                if (Double.isNaN(w) || w < 0.01 || w > 100) {
                    host.toast("Bobot harus angka 0,01–100.");
                    return false;
                }
                String subjectId = Common.selectedId(subjectSp, ids);
                if (subjectId.length() == 0) {
                    host.toast("Pilih mapel.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("subjectId", subjectId);
                    body.put("name", nameVal);
                    body.put("weight", w);
                    host.showLoading("Menyimpan bobot nilai...");
                    Api.Cb cb = new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Bobot nilai disimpan.");
                            api.invalidateOptions();
                            load();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    };
                    if (editing == null) api.post("/grade-weights", body, cb);
                    else api.put("/grade-weights/" + Ui.str(editing, "id"), body, cb);
                } catch (Exception e) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }
}
