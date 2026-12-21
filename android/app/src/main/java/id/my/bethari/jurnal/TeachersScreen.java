package id.my.bethari.jurnal;

import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

public class TeachersScreen extends Screen {
    private LinearLayout content;
    private ScrollView scroll;
    private JSONArray items = new JSONArray();
    private JSONObject stats = new JSONObject();
    private JSONObject paging = new JSONObject();
    private int page = 1;
    private String q = "";
    private EditText searchField;

    public TeachersScreen(MainActivity host) {
        super(host);
    }

    @Override
    public String title() {
        return "Guru";
    }

    @Override
    public View createView() {
        LinearLayout page = Ui.column(host, 16);
        page.setBackgroundColor(Ui.PAGE_BG);
        content = Ui.column(host, 0);
        page.addView(content);
        scroll = Ui.scroll(host, page);
        loadData();
        return scroll;
    }

    private void loadData() {
        host.showLoading("Memuat data guru...");
        String path = "/teachers?page=" + page + "&pageSize=10"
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
                content.removeAllViews();
                content.addView(errorView(message, new Runnable() {
                    @Override
                    public void run() {
                        loadData();
                    }
                }));
            }
        });
    }

    private void render() {
        content.removeAllViews();
        LinearLayout top = Ui.row(host);
        LinearLayout tc = Ui.column(host, 0);
        tc.addView(Ui.sectionTitle(host, "Daftar Guru"));
        tc.addView(Ui.muted(host, "Total " + Ui.intVal(paging, "total", 0) + " guru · urut nama A–Z"));
        top.addView(tc, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(Ui.button(host, "Tambah", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openAddForm();
            }
        }));
        content.addView(top);

        LinearLayout summary = Ui.card(host);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.topMargin = dp(10);
        summary.addView(Ui.text(host, "Aktif " + Ui.intVal(stats, "active", 0)
                + " · Nonaktif " + Ui.intVal(stats, "inactive", 0)
                + " · Email sekolah " + Ui.intVal(stats, "schoolEmail", 0)
                + " · Wali kelas " + Ui.intVal(stats, "waliKelas", 0), 13, Ui.TEXT, false));
        content.addView(summary, slp);

        LinearLayout filter = Ui.card(host);
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.topMargin = dp(10);
        searchField = Ui.textInput(host, "Cari nama atau email");
        searchField.setText(q);
        Common.wrapField(host, filter, "Pencarian", searchField);
        filter.addView(Ui.button(host, "Cari", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                q = searchField.getText().toString().trim();
                page = 1;
                host.showLoading("Memuat data guru...");
                loadData();
            }
        }), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        content.addView(filter, flp);

        if (items.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            content.addView(emptyView("Belum ada akun guru yang cocok."), lp);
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
            boolean active = row.optBoolean("isActive", false);
            head.addView(active ? Ui.badge(host, "Aktif", Ui.TABLE_HEADER, Ui.PETROL)
                    : Ui.badge(host, "Nonaktif", Ui.MUTED_BG, Ui.MUTED));
            card.addView(head);
            card.addView(Ui.text(host, Ui.str(row, "email"), 12, Ui.MUTED, false));
            LinearLayout actions = Ui.row(host);
            LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            ap.topMargin = dp(8);
            actions.addView(Ui.smallButton(host, "Reset Password", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openResetDialog(row);
                }
            }));
            LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            tlp.leftMargin = dp(8);
            actions.addView(Ui.smallButton(host, active ? "Nonaktifkan" : "Aktifkan", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    toggleActive(row);
                }
            }), tlp);
            card.addView(actions, ap);
            content.addView(card, lp);
        }
        Common.addPager(host, content, Ui.intVal(paging, "page", 1),
                Ui.intVal(paging, "totalPages", 1), new Common.PagerCb() {
                    @Override
                    public void go(int p) {
                        page = p;
                        host.showLoading("Memuat data guru...");
                        loadData();
                    }
                });
    }

    private void openAddForm() {
        LinearLayout form = Ui.column(host, 0);
        final EditText name = Ui.textInput(host, "Nama lengkap");
        Common.wrapField(host, form, "Nama lengkap", name);
        final EditText email = Ui.emailInput(host, "guru@sekolah.id");
        Common.wrapField(host, form, "Email", email);
        final EditText password = Ui.passwordInput(host, "Minimal 6 karakter");
        Common.wrapField(host, form, "Password awal", password);
        Ui.formDialog(host, "Tambah Guru", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String n = name.getText().toString().trim();
                String e = email.getText().toString().trim();
                String p = password.getText().toString();
                if (n.length() < 2) {
                    host.toast("Nama minimal 2 karakter.");
                    return false;
                }
                if (e.length() == 0 || !e.contains("@")) {
                    host.toast("Format email tidak valid.");
                    return false;
                }
                if (p.length() < 6) {
                    host.toast("Password minimal 6 karakter.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("name", n);
                    body.put("email", e);
                    body.put("password", p);
                    host.showLoading("Menyimpan akun guru...");
                    api.post("/teachers", body, new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Akun guru berhasil dibuat.");
                            loadData();
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    });
                } catch (Exception ex) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }

    private void openResetDialog(final JSONObject row) {
        LinearLayout form = Ui.column(host, 0);
        form.addView(Ui.muted(host, "Atur password baru untuk " + Ui.str(row, "name")
                + " (" + Ui.str(row, "email") + ")."));
        final EditText password = Ui.passwordInput(host, "Minimal 6 karakter");
        Common.wrapField(host, form, "Password baru", password);
        Ui.formDialog(host, "Reset Password", form, "Simpan", new Ui.Submit() {
            @Override
            public boolean run() {
                String p = password.getText().toString();
                if (p.length() < 6) {
                    host.toast("Password minimal 6 karakter.");
                    return false;
                }
                try {
                    JSONObject body = new JSONObject();
                    body.put("newPassword", p);
                    host.showLoading("Menyimpan password...");
                    api.post("/teachers/" + Ui.str(row, "id") + "/reset-password", body, new Api.Cb() {
                        @Override
                        public void ok(JSONObject res) {
                            host.hideLoading();
                            host.toast("Password " + Ui.str(row, "name") + " berhasil direset.");
                        }

                        @Override
                        public void fail(String message) {
                            host.hideLoading();
                            Ui.alert(host, "Gagal", message);
                        }
                    });
                } catch (Exception ex) {
                    host.toast("Data tidak valid.");
                    return false;
                }
                return true;
            }
        });
    }

    private void toggleActive(final JSONObject row) {
        final boolean active = row.optBoolean("isActive", false);
        if (active) {
            Ui.confirm(host, "Nonaktifkan Akun Guru?", "Akun " + Ui.str(row, "name")
                    + " akan dinonaktifkan dan tidak bisa login sampai diaktifkan kembali.", "Nonaktifkan", new Runnable() {
                @Override
                public void run() {
                    doToggle(row, true);
                }
            });
        } else {
            doToggle(row, false);
        }
    }

    private void doToggle(final JSONObject row, final boolean wasActive) {
        host.showLoading("Memperbarui status akun...");
        api.post("/teachers/" + Ui.str(row, "id") + "/toggle", new JSONObject(), new Api.Cb() {
            @Override
            public void ok(JSONObject res) {
                host.hideLoading();
                host.toast(wasActive ? "Akun dinonaktifkan." : "Akun diaktifkan.");
                loadData();
            }

            @Override
            public void fail(String message) {
                host.hideLoading();
                Ui.alert(host, "Gagal", message);
            }
        });
    }
}
