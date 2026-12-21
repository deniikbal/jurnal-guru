package id.my.bethari.jurnal;

import android.graphics.Typeface;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class AttendanceFormScreen extends Screen {
    private final String scheduleId;
    private final String date;
    private LinearLayout content;
    private ScrollView scroll;
    private final List<Button[]> statusButtons = new ArrayList<Button[]>();
    private final List<String> studentIds = new ArrayList<String>();
    private static final String[] STATUSES = {"Hadir", "Sakit", "Izin", "Alpa"};
    private static final String[] STATUS_LABELS = {"H", "S", "I", "A"};

    public AttendanceFormScreen(MainActivity host, String scheduleId, String date) {
        super(host);
        this.scheduleId = scheduleId;
        this.date = date;
    }

    @Override
    public String title() {
        return "Isi Kehadiran";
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
        host.showLoading("Memuat data kehadiran...");
        api.get("/attendance/session?scheduleId=" + scheduleId + "&date=" + date, new Api.Cb() {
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
        statusButtons.clear();
        studentIds.clear();
        JSONObject schedule = body.optJSONObject("schedule");
        if (schedule == null) schedule = new JSONObject();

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
        LinearLayout metaBadges = Ui.row(host);
        metaBadges.setPadding(0, dp(8), 0, 0);
        metaBadges.addView(body.optBoolean("existing", false)
                ? Ui.badge(host, "Sudah diisi", Ui.TABLE_HEADER, Ui.PETROL)
                : Ui.badge(host, "Belum diisi", Ui.MUTED_BG, Ui.MUTED));
        LinearLayout.LayoutParams allLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        allLp.leftMargin = dp(8);
        Button allHadir = Ui.smallButton(host, "Semua Hadir", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                for (Button[] buttons : statusButtons) selectStatus(buttons, 0);
            }
        });
        allHadir.setTextSize(11);
        metaBadges.addView(allHadir, allLp);
        meta.addView(metaBadges);
        content.addView(meta);

        JSONArray students = Common.arr(body, "students");
        if (students.length() == 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(10);
            content.addView(emptyView("Belum ada siswa di kelas ini."), lp);
            return;
        }
        Common.addSectionHeader(host, content, "Daftar Siswa", students.length()
                + " siswa · H Hadir · S Sakit · I Izin · A Alpa");
        for (int i = 0; i < students.length(); i++) {
            JSONObject s = Common.obj(students, i);
            if (s == null) continue;
            LinearLayout card = Ui.card(host);
            card.setPadding(dp(14), dp(10), dp(14), dp(10));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            LinearLayout row = Ui.row(host);
            row.setGravity(android.view.Gravity.CENTER_VERTICAL);
            LinearLayout textCol = Ui.column(host, 0);
            textCol.addView(Ui.text(host, Ui.str(s, "name"), 14, Ui.TEXT, true));
            LinearLayout.LayoutParams nl = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            nl.topMargin = dp(2);
            textCol.addView(Ui.text(host, "NIS " + Ui.str(s, "nis"), 11, Ui.MUTED, false), nl);
            row.addView(textCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            LinearLayout statusRow = Ui.row(host);
            final Button[] buttons = new Button[STATUSES.length];
            int selected = 0;
            for (int k = 0; k < STATUSES.length; k++) {
                if (STATUSES[k].equals(Ui.str(s, "status"))) selected = k;
            }
            for (int k = 0; k < STATUSES.length; k++) {
                final int index = k;
                Button b = new Button(host);
                b.setAllCaps(false);
                b.setText(STATUS_LABELS[k]);
                b.setContentDescription(STATUSES[k]);
                b.setTooltipText(STATUSES[k]);
                b.setTextSize(12);
                b.setTypeface(Ui.fontMedium(host));
                b.setGravity(android.view.Gravity.CENTER);
                b.setIncludeFontPadding(false);
                b.setMinWidth(0);
                b.setMinimumWidth(0);
                b.setMinHeight(0);
                b.setMinimumHeight(0);
                b.setPadding(0, 0, 0, 0);
                b.setStateListAnimator(null);
                b.setElevation(0);
                b.setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        selectStatus(buttons, index);
                    }
                });
                buttons[k] = b;
                LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(0, dp(44), 1f);
                if (k > 0) bp.leftMargin = dp(3);
                statusRow.addView(b, bp);
            }
            selectStatus(buttons, selected);
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(dp(185), ViewGroup.LayoutParams.WRAP_CONTENT);
            rp.leftMargin = dp(8);
            row.addView(statusRow, rp);
            card.addView(row);
            content.addView(card, lp);
            statusButtons.add(buttons);
            studentIds.add(Ui.str(s, "id"));
        }

        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bp.topMargin = dp(14);
        content.addView(Ui.button(host, "Simpan Kehadiran", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                save();
            }
        }), bp);
    }

    private void selectStatus(Button[] buttons, int selected) {
        for (int k = 0; k < buttons.length; k++) {
            Button b = buttons[k];
            boolean on = k == selected;
            b.setSelected(on);
            b.setTextColor(on ? Ui.WHITE : statusColor(k));
            b.setBackground(Ui.pressable(host, on ? statusColor(k) : Ui.CARD,
                    on ? statusColor(k) : Ui.BORDER_SOFT, 8));
        }
    }

    private int statusColor(int index) {
        if (index == 0) return Ui.SUCCESS;
        if (index == 1) return Ui.WARNING;
        if (index == 2) return Ui.INFO;
        return Ui.DANGER;
    }

    private void save() {
        try {
            JSONArray records = new JSONArray();
            for (int i = 0; i < studentIds.size(); i++) {
                JSONObject rec = new JSONObject();
                rec.put("studentId", studentIds.get(i));
                int selected = 0;
                Button[] buttons = statusButtons.get(i);
                for (int k = 0; k < buttons.length; k++) {
                    if (buttons[k].isSelected()) selected = k;
                }
                rec.put("status", STATUSES[selected]);
                records.put(rec);
            }
            if (records.length() == 0) {
                host.toast("Tidak ada siswa.");
                return;
            }
            JSONObject body = new JSONObject();
            body.put("scheduleId", scheduleId);
            body.put("date", date);
            body.put("records", records);
            host.showLoading("Menyimpan kehadiran...");
            api.post("/attendance/session", body, new Api.Cb() {
                @Override
                public void ok(JSONObject res) {
                    host.hideLoading();
                    host.toast("Kehadiran tersimpan.");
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
