package id.my.bethari.jurnal;

import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;

import org.json.JSONArray;
import org.json.JSONObject;

public class SubjectsScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONArray subjects = new JSONArray();

    public SubjectsScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Mata Pelajaran";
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
        host.showLoading("Memuat mapel...");
        api.get("/subjects", new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
                subjects = Common.arr(body, "items");
                render();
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

    private void render() {
        content.removeAllViews();
        LinearLayout top = Ui.row(host);
        LinearLayout textCol = Ui.column(host, 0);
        textCol.addView(Ui.sectionTitle(host, "Daftar Mapel"));
        textCol.addView(Ui.muted(host, "Total " + subjects.length() + " mata pelajaran"));
        top.addView(textCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openForm(null);
            }
        }));
        content.addView(top);

        if (subjects.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            content.addView(emptyView("Belum ada mata pelajaran."), lp);
            return;
        }
        for (int i = 0; i < subjects.length(); i++) {
            final JSONObject row = Common.obj(subjects, i);
            if (row == null) continue;
            LinearLayout card = Common.listCard(host, Common.moduleIcon("Mapel"),
                    Ui.str(row, "mapel"), null, null, null);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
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
        Ui.confirm(host, "Hapus Mapel?", "Hapus mata pelajaran " + Ui.str(row, "mapel")
                        + "? Jadwal dan bobot nilai mapel ini juga akan terhapus.", "Hapus", new Runnable() {
            @Override
            public void run() {
                host.showLoading("Menghapus mapel...");
                api.delete("/subjects/" + Ui.str(row, "id"), new Api.Cb() {
                    @Override
                    public void ok(JSONObject res) {
                        host.hideLoading();
                        host.toast("Mapel dihapus.");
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
        final EditText name = Ui.textInput(host, "Contoh: Matematika");
        if (editing != null) name.setText(Ui.str(editing, "mapel"));
        Common.wrapField(host, form, "Nama mapel", name);
        Ui.formDialog(host, editing == null ? "Tambah Mapel" : "Edit Mapel", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String v = name.getText().toString().trim();
                if (v.length() == 0) {
                    host.toast("Nama mapel wajib diisi.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("mapel", v);
                    host.showLoading("Menyimpan mapel...");
                    Api.Cb cb = new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Mapel disimpan.");
                            api.invalidateOptions();
                            load();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    };
                    if (editing == null) api.post("/subjects", body, cb);
                    else api.put("/subjects/" + Ui.str(editing, "id"), body, cb);
                } catch (Exception e) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }
}
