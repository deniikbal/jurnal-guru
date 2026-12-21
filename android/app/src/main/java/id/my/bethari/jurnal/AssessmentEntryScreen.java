package id.my.bethari.jurnal;

import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class AssessmentEntryScreen extends Screen {
    private final String journalId;
    private LinearLayout content;
    private ScrollView scroll;
    private final List<String> studentIds = new ArrayList<String>();
    private final List<EditText> scoreFields = new ArrayList<EditText>();

    public AssessmentEntryScreen(MainActivity host, String journalId) {
        super(host);
        this.journalId = journalId;
    }

    @Override
    public String title() {
        return "Isi Nilai";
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
        host.showLoading("Memuat data nilai...");
        api.get("/assessments/entry?journalId=" + journalId, new Api.Cb() {
            @Override
            public void ok(JSONObject body) {
                host.hideLoading();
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

    private void render(JSONObject body) {
        content.removeAllViews();
        studentIds.clear();
        scoreFields.clear();
        JSONObject journal = body.optJSONObject("journal");
        if (journal == null) journal = new JSONObject();

        LinearLayout meta = Ui.card(host);
        meta.addView(Ui.text(host, Ui.str(journal, "title"), 17, Ui.TEXT, true));
        LinearLayout head = Ui.row(host);
        head.setPadding(0, dp(6), 0, 0);
        head.addView(Ui.text(host, Ui.str(journal, "mapel"), 14, Ui.TEXT, true));
        android.widget.TextView chip = Common.chip(host, Ui.str(journal, "classroom"));
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cp.leftMargin = dp(8);
        head.addView(chip, cp);
        meta.addView(head);
        meta.addView(Ui.text(host, Ui.longDate(Ui.str(journal, "date")) + " · " + Ui.str(journal, "hari")
                + " · Jam ke-" + Ui.intVal(journal, "jamKe", 0) + " · " + Ui.str(journal, "jamMulai")
                + "–" + Ui.str(journal, "jamSelesai"), 12, Ui.MUTED, false));
        meta.addView(Ui.text(host, "Isi nilai 0–100 untuk siswa yang dinilai. Kosongkan siswa yang tidak dinilai.",
                12, Ui.MUTED, false));
        content.addView(meta);

        Common.addSectionHeader(host, content, "Daftar Siswa", "Nilai siswa kelas ini.");
        JSONArray students = Common.arr(body, "students");
        if (students.length() == 0) {
            content.addView(emptyView("Belum ada siswa di kelas ini."));
        } else {
            for (int i = 0; i < students.length(); i++) {
                JSONObject s = Common.obj(students, i);
                if (s == null) continue;
                LinearLayout row = Ui.card(host);
                row.setPadding(dp(12), dp(8), dp(12), dp(8));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(8);
                LinearLayout line = Ui.row(host);
                LinearLayout textCol = Ui.column(host, 0);
                textCol.addView(Ui.text(host, Ui.str(s, "name"), 14, Ui.TEXT, true));
                textCol.addView(Ui.text(host, "NIS " + Ui.str(s, "nis"), 11, Ui.MUTED, false));
                line.addView(textCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                EditText score = Ui.numberInput(host, "0–100");
                score.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
                if (s.has("score") && !s.isNull("score")) {
                    score.setText(Ui.num(Ui.doubleVal(s, "score", Double.NaN)));
                }
                line.addView(score, new LinearLayout.LayoutParams(dp(92), ViewGroup.LayoutParams.WRAP_CONTENT));
                row.addView(line);
                content.addView(row, lp);
                studentIds.add(Ui.str(s, "id"));
                scoreFields.add(score);
            }
        }
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bp.topMargin = dp(14);
        content.addView(Ui.button(host, "Simpan Nilai", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                save();
            }
        }), bp);
    }

    private void save() {
        try {
            JSONArray scores = new JSONArray();
            for (int i = 0; i < studentIds.size(); i++) {
                String raw = scoreFields.get(i).getText().toString().trim();
                if (raw.length() == 0) continue;
                double val = Ui.parseDouble(raw);
                if (Double.isNaN(val) || val < 0 || val > 100) {
                    host.toast("Nilai harus berupa angka 0–100.");
                    scoreFields.get(i).requestFocus();
                    return;
                }
                JSONObject rec = new JSONObject();
                rec.put("studentId", studentIds.get(i));
                rec.put("score", val);
                scores.put(rec);
            }
            if (scores.length() == 0) {
                host.toast("Isi minimal satu nilai.");
                return;
            }
            JSONObject body = new JSONObject();
            body.put("journalId", journalId);
            body.put("scores", scores);
            host.showLoading("Menyimpan nilai...");
            api.post("/assessments/entry", body, new Api.Cb() {
                @Override
                public void ok(JSONObject res) {
                    host.hideLoading();
                    host.toast("Nilai tersimpan.");
                    host.pop();
                }

                @Override
                public void fail(String message) {
                    host.hideLoading();
                    Ui.alert(host, "Gagal", message);
                }
            });
        } catch (Exception e) {
            host.toast("Data tidak valid.");
        }
    }
}
