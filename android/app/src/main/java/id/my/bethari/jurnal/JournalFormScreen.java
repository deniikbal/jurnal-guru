package id.my.bethari.jurnal;

import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class JournalFormScreen extends Screen {
    private final String scheduleId;
    private final String date;
    private LinearLayout content;
    private ScrollView scroll;
    private EditText materiField;
    private Switch assessmentSwitch;
    private Spinner weightSpinner;
    private final List<String> weightIds = new ArrayList<String>();
    private final List<String> studentIds = new ArrayList<String>();
    private final List<EditText> scoreFields = new ArrayList<EditText>();
    private LinearLayout weightGroup;
    private LinearLayout scoresGroup;

    public JournalFormScreen(MainActivity host, String scheduleId, String date) {
        super(host);
        this.scheduleId = scheduleId;
        this.date = date;
    }

    @Override
    public String title() {
        return "Jurnal Harian";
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
        host.showLoading("Memuat jurnal...");
        api.get("/journals/session?scheduleId=" + scheduleId + "&date=" + date, new Api.Cb() {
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
        weightIds.clear();
        JSONObject schedule = body.optJSONObject("schedule");
        if (schedule == null) schedule = new JSONObject();
        JSONObject journal = body.optJSONObject("journal");
        boolean isEdit = journal != null;

        LinearLayout meta = Ui.card(host);
        LinearLayout head = Ui.row(host);
        head.addView(Ui.text(host, Ui.str(schedule, "mapel"), 16, Ui.TEXT, true));
        TextView chip = Common.chip(host, Ui.str(schedule, "classroom"));
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cp.leftMargin = dp(8);
        head.addView(chip, cp);
        meta.addView(head);
        meta.addView(Ui.text(host, Ui.longDate(date) + " · " + Ui.str(schedule, "hari")
                + " · Jam ke-" + Ui.intVal(schedule, "jamKe", 0) + " · "
                + Ui.str(schedule, "jamMulai") + "–" + Ui.str(schedule, "jamSelesai"), 12, Ui.MUTED, false));
        if (Ui.str(schedule, "teacherName").length() > 0) {
            meta.addView(Ui.text(host, "Guru: " + Ui.str(schedule, "teacherName"), 12, Ui.MUTED, false));
        }
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mp.topMargin = dp(8);
        meta.addView(isEdit ? Ui.badge(host, "Edit jurnal", Ui.TABLE_HEADER, Ui.PETROL)
                : Ui.badge(host, "Jurnal baru", Ui.MUTED_BG, Ui.MUTED), mp);
        content.addView(meta);

        LinearLayout form = Ui.card(host);
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        fp.topMargin = dp(12);
        materiField = Ui.input(host, "Materi / kegiatan pembelajaran", InputType.TYPE_CLASS_TEXT
                | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        if (journal != null) materiField.setText(Ui.str(journal, "materi"));
        Common.wrapField(host, form, "Materi", materiField);

        LinearLayout switchRow = Ui.row(host);
        assessmentSwitch = new Switch(host);
        assessmentSwitch.setText("Ada penilaian pada pertemuan ini");
        assessmentSwitch.setTextSize(14);
        assessmentSwitch.setTextColor(Ui.TEXT);
        assessmentSwitch.setChecked(journal != null && journal.optBoolean("hasAssessment", false));
        switchRow.addView(assessmentSwitch);
        form.addView(switchRow);

        final JSONArray weights = Common.arr(body, "gradeWeights");
        weightGroup = Ui.column(host, 0);
        weightSpinner = Ui.spinner(host);
        List<String> labels = new ArrayList<String>();
        for (int i = 0; i < weights.length(); i++) {
            JSONObject w = Common.obj(weights, i);
            if (w == null) continue;
            weightIds.add(Ui.str(w, "id"));
            labels.add(Ui.str(w, "name") + " (" + Ui.numField(w, "weight") + "%)");
        }
        if (labels.isEmpty()) {
            labels.add("Belum ada jenis penilaian");
            weightIds.add("");
        }
        Common.setupSpinner(weightSpinner, labels, weightIds,
                journal != null ? Ui.str(journal, "gradeWeightId") : "");
        Common.wrapSpinner(host, weightGroup, "Jenis penilaian", weightSpinner);
        if (weights.length() == 0) {
            weightGroup.addView(Ui.text(host, "Belum ada bobot nilai untuk mapel ini. Tambahkan dulu di menu Bobot Nilai.",
                    12, Ui.DANGER, false));
        }
        form.addView(weightGroup);
        content.addView(form, fp);

        Common.addSectionHeader(host, content, "Nilai Siswa", "Isi 0–100 untuk siswa yang dinilai. Kosongkan yang tidak dinilai.");
        scoresGroup = Ui.column(host, 0);
        JSONArray students = Common.arr(body, "students");
        if (students.length() == 0) {
            scoresGroup.addView(emptyView("Belum ada siswa di kelas ini."));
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
                score.setMinimumWidth(dp(84));
                if (s.has("score") && !s.isNull("score")) {
                    score.setText(Ui.num(Ui.doubleVal(s, "score", Double.NaN)));
                }
                line.addView(score, new LinearLayout.LayoutParams(dp(92), ViewGroup.LayoutParams.WRAP_CONTENT));
                row.addView(line);
                scoresGroup.addView(row, lp);
                studentIds.add(Ui.str(s, "id"));
                scoreFields.add(score);
            }
        }
        content.addView(scoresGroup);

        final boolean startOn = assessmentSwitch.isChecked();
        weightGroup.setVisibility(startOn ? View.VISIBLE : View.GONE);
        scoresGroup.setVisibility(startOn ? View.VISIBLE : View.GONE);
        assessmentSwitch.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                weightGroup.setVisibility(isChecked ? View.VISIBLE : View.GONE);
                scoresGroup.setVisibility(isChecked ? View.VISIBLE : View.GONE);
            }
        });

        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bp.topMargin = dp(14);
        content.addView(Ui.button(host, "Simpan Jurnal", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                save();
            }
        }), bp);
    }

    private void save() {
        String materi = materiField.getText().toString().trim();
        if (materi.length() < 3) {
            host.toast("Materi wajib diisi (minimal 3 karakter).");
            return;
        }
        boolean hasAssessment = assessmentSwitch.isChecked();
        String weightId = "";
        if (hasAssessment) {
            if (weightIds.isEmpty() || Common.selectedId(weightSpinner, weightIds).length() == 0) {
                host.toast("Pilih jenis penilaian. Bila daftar kosong, tambahkan dulu di menu Bobot Nilai.");
                return;
            }
            weightId = Common.selectedId(weightSpinner, weightIds);
        }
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
            if (hasAssessment && scores.length() == 0) {
                host.toast("Isi minimal satu nilai, atau matikan pilihan Ada penilaian.");
                return;
            }
            JSONObject body = new JSONObject();
            body.put("scheduleId", scheduleId);
            body.put("date", date);
            body.put("materi", materi);
            body.put("hasAssessment", hasAssessment);
            if (hasAssessment) body.put("gradeWeightId", weightId);
            body.put("scores", scores);
            host.showLoading("Menyimpan jurnal...");
            api.post("/journals/session", body, new Api.Cb() {
                @Override
                public void ok(JSONObject res) {
                    host.hideLoading();
                    host.toast("Jurnal tersimpan.");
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
